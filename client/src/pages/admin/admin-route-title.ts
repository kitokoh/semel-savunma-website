/** Keep the navigation selection and top-bar title on the same route boundary. */
export function isAdminPageActive(location: string, target: string) {
  const path = (location.split(/[?#]/, 1)[0] ?? "").replace(/\/+$/, "") || "/";
  return path === target || (target !== "/admin" && path.startsWith(target + "/"));
}
