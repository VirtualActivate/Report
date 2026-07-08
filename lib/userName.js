// There's no login in this app — access is controlled by keeping the URL
// private. So "who entered this" can only ever be self-reported, not
// verified. This stores a name in the browser's localStorage once, and
// every save (Daily Entry, Material Takeoff, Stock Log) stamps it onto the
// record as created_by / updated_by, so there's at least a visible trail
// of who said they made each change — useful for catching mistakes and
// having a conversation about a discrepancy, but it is not proof of
// identity. Anyone can type any name. Treat it accordingly.

const STORAGE_KEY = "ciq_user_name";

export function getStoredUserName() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "";
  } catch (e) {
    return "";
  }
}

export function setStoredUserName(name) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, name);
  } catch (e) {
    // localStorage unavailable (private browsing etc) — fail silently,
    // attribution just won't persist across page loads for this user.
  }
}
