import os
import re
import json
import time
import base64
import hashlib
import tempfile
import subprocess
from pathlib import Path
from urllib.parse import urlparse, urljoin

import requests

BUCKET = "guilde-cinema-native"
ROOT = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
DRIVE_KEY = os.environ["GOOGLE_DRIVE_API_KEY"]
FOLDER = os.environ["GOOGLE_DRIVE_FOLDER_ID"].strip()
DRIVE = "https://www.googleapis.com/drive/v3/files"

match = re.search(r"/folders/([\w-]+)|[?&]id=([\w-]+)", FOLDER)
if match:
    FOLDER = match.group(1) or match.group(2)

assert re.fullmatch(r"[\w-]{10,100}", FOLDER)
assert re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", ROOT)

PROJECT = urlparse(ROOT).hostname.split(".")[0]
STORAGE = ROOT + "/storage/v1"
PUBLIC = STORAGE + f"/object/public/{BUCKET}/"
TUS = f"https://{PROJECT}.storage.supabase.co/storage/v1/upload/resumable"
MAX_SIZE = 2 * 1024**3
CHUNK = 6 * 1024**2

auth = {
    "Authorization": "Bearer " + KEY,
    "apikey": KEY
}

drive_headers = {"X-Goog-Api-Key": DRIVE_KEY}
http = requests.Session()

def check(r):
    r.raise_for_status()
    return r

def missing(r):
    if r.status_code == 404:
        return True
    try:
        return str(r.json().get("statusCode")) == "404"
    except Exception:
        return False

def list_drive(parent):
    files = []
    token = None
    while True:
        params = {
            "q": f"'{parent}' in parents and trashed = false",
            "fields": "nextPageToken,files(id,name,mimeType,modifiedTime,md5Checksum,size,capabilities(canDownload))",
            "pageSize": 200
        }
        if token:
            params["pageToken"] = token

        data = check(http.get(
            DRIVE, params=params,
            headers=drive_headers, timeout=30
        )).json()

        files.extend(data.get("files", []))
        token = data.get("nextPageToken")
        if not token:
            return files

def ensure_bucket():
    r = http.get(
        f"{STORAGE}/bucket/{BUCKET}",
        headers=auth, timeout=30
    )

    if missing(r):
        check(http.post(
            f"{STORAGE}/bucket",
            headers=auth,
            json={
                "id": BUCKET,
                "name": BUCKET,
                "public": True,
                "allowed_mime_types": ["video/mp4", "application/json"]
            },
            timeout=30
        ))
    else:
        check(r)
        if not r.json().get("public"):
            raise RuntimeError("Bucket existant privé : arrêt.")

def load_index():
    r = http.get(
        PUBLIC + "index.json",
        params={"v": time.time_ns()},
        timeout=30
    )

    if missing(r):
        return {"videos": {}}

    data = check(r).json()
    assert isinstance(data.get("videos"), dict)
    return data

def save_index(index):
    check(http.post(
        f"{STORAGE}/object/{BUCKET}/index.json",
        headers={
            **auth,
            "Content-Type": "application/json",
            "Cache-Control": "max-age=60",
            "x-upsert": "true"
        },
        data=json.dumps(index).encode(),
        timeout=30
    ))

def download(file, path):
    count = 0

    with check(http.get(
        f"{DRIVE}/{file['id']}",
        params={"alt": "media"},
        headers=drive_headers,
        stream=True,
        timeout=(20, 90)
    )) as r:
        with open(path, "wb") as out:
            for block in r.iter_content(1024**2):
                count += len(block)
                if count > MAX_SIZE:
                    raise RuntimeError("Fichier supérieur à 2 Gio.")
                out.write(block)

    if file.get("size") and count != int(file["size"]):
        raise RuntimeError("Téléchargement incomplet.")

def convert(src, dst):
    streams = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error",
        "-show_streams", "-of", "json", str(src)
    ]))["streams"]

    v = next(s for s in streams if s["codec_type"] == "video")
    a = next((s for s in streams if s["codec_type"] == "audio"), None)

    compatible = (
        v.get("codec_name") == "h264"
        and v.get("pix_fmt") == "yuv420p"
        and v.get("width", 0) <= 1920
        and v.get("height", 0) <= 1080
        and (a is None or a.get("codec_name") == "aac")
    )

    cmd = [
        "ffmpeg", "-nostdin", "-y", "-loglevel", "error",
        "-i", str(src), "-map", "0:v:0", "-map", "0:a:0?"
    ]

    if compatible:
        cmd += ["-c", "copy"]
    else:
        cmd += [
            "-vf", "scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
            "-c:v", "libx264", "-preset", "fast",
            "-crf", "22", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k"
        ]

    subprocess.run(
        cmd + ["-movflags", "+faststart", str(dst)],
        check=True, timeout=2400
    )

def upload(path, object_name):
    size = path.stat().st_size

    metadata = {
        "bucketName": BUCKET,
        "objectName": object_name,
        "contentType": "video/mp4",
        "cacheControl": "86400"
    }

    encoded = ",".join(
        k + " " + base64.b64encode(v.encode()).decode()
        for k, v in metadata.items()
    )

    headers = {**auth, "Tus-Resumable": "1.0.0"}

    r = check(http.post(
        TUS,
        headers={
            **headers,
            "Upload-Length": str(size),
            "Upload-Metadata": encoded,
            "x-upsert": "true"
        },
        timeout=60
    ))

    location = urljoin(TUS, r.headers["Location"])

    assert urlparse(location).scheme == "https"
    assert urlparse(location).hostname in {
        urlparse(ROOT).hostname, urlparse(TUS).hostname
    }

    with open(path, "rb") as f:
        offset = 0

        while offset < size:
            f.seek(offset)
            block = f.read(CHUNK)

            for attempt in range(3):
                try:
                    response = check(http.patch(
                        location,
                        headers={
                            **headers,
                            "Upload-Offset": str(offset),
                            "Content-Type": "application/offset+octet-stream"
                        },
                        data=block,
                        timeout=180
                    ))

                    new_offset = int(response.headers["Upload-Offset"])
                    assert offset < new_offset <= size
                    offset = new_offset
                    break

                except (requests.RequestException, KeyError):
                    if attempt == 2:
                        raise

                    time.sleep(3)

                    recovered = int(check(http.head(
                        location, headers=headers, timeout=30
                    )).headers["Upload-Offset"])

                    if recovered != offset:
                        offset = recovered
                        break

def readable(object_name):
    with http.get(
        PUBLIC + object_name,
        headers={"Range": "bytes=0-0"},
        stream=True, timeout=30
    ) as r:
        return (
            r.status_code == 206
            and "video/mp4" in r.headers.get("Content-Type", "")
        )

ensure_bucket()
index = load_index()
root_files = list_drive(FOLDER)
files = list(root_files)

for f in root_files:
    if f["mimeType"] == "application/vnd.google-apps.folder":
        files.extend(list_drive(f["id"]))

errors = 0
seen = set()

for file in files:
    id = file["id"]

    if not file["mimeType"].startswith("video/"):
        continue
    if not re.fullmatch(r"[\w-]{10,100}", id) or id in seen:
        continue

    seen.add(id)

    try:
        if file.get("capabilities", {}).get("canDownload") is False:
            raise RuntimeError("Téléchargement interdit par Drive.")

        if int(file.get("size") or 0) > MAX_SIZE:
            raise RuntimeError("Vidéo supérieure à 2 Gio.")

        version = hashlib.sha256(
            "|".join(str(file.get(k, "")) for k in
                ["id", "md5Checksum", "modifiedTime", "size"]
            ).encode()
        ).hexdigest()[:16]

        obj = f"{id}/{version}.mp4"

        if index["videos"].get(id, {}).get("object") == obj:
            print("Déjà synchronisée :", file["name"], flush=True)
            continue

        print("Synchronisation :", file["name"], flush=True)

        if not readable(obj):
            with tempfile.TemporaryDirectory() as directory:
                src = Path(directory) / "source"
                dst = Path(directory) / "native.mp4"

                download(file, src)
                convert(src, dst)
                upload(dst, obj)

        for attempt in range(3):
            if readable(obj):
                break
            time.sleep(3)
        else:
            raise RuntimeError("Lecture native non confirmée.")

        index["videos"][id] = {
            "object": obj,
            "version": version
        }

        save_index(index)
        print("PRÊTE :", file["name"], flush=True)

    except Exception as error:
        errors += 1
        print("ÉCHEC :", file["name"], str(error), flush=True)

print("Vidéos synchronisées :", len(index["videos"]))

if errors:
    raise SystemExit(f"{errors} échec(s). Secours Drive conservé.")
