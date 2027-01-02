// Satori place mal un élément « position: absolute » posé avec right lorsqu'il est enveloppé dans un
// fragment React : le fragment compte comme une boîte vide et l'élément sort de l'image, sans erreur.
// On déplie donc les fragments (et les petits composants qui en renvoient) avant chaque rendu.
import { createElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";

function list(node: ReactNode): ReactNode[] {
  if (Array.isArray(node)) return node.flatMap(list);
  if (node === null || node === undefined || typeof node === "boolean" || node === "") return [];
  if (!isValidElement(node)) return [node];
  const props = node.props as { children?: ReactNode };
  if (node.type === Fragment) return list(props.children);
  // Les visuels OG sont des fonctions pures, sans hooks : on peut les appeler ici.
  if (typeof node.type === "function") return list((node.type as (p: unknown) => ReactNode)(node.props));
  if (props.children === undefined) return [node];
  const kids = list(props.children);
  return [createElement(node.type as string, { ...props, key: node.key }, ...kids)];
}

export function flatten(node: ReactElement): ReactElement {
  const out = list(node);
  return (out.length === 1 ? out[0] : createElement("div", { style: { display: "flex", width: "100%", height: "100%" } }, ...out)) as ReactElement;
}
