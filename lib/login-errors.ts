// The only values the sign-in page accepts in its ?error= address.
export const LOGIN_ERRORS = {
  state: "That sign-in link expired. Start again from this page.",
  access_denied: "Discord sign-in was cancelled.",
  rate_limited: "Too many sign-in attempts. Wait a minute and try again.",
  config: "Sign-in is not set up on this server.",
  no_code: "Discord did not finish the sign-in. Try again.",
  auth_failed: "Sign-in failed. Try again.",
} as const

export type LoginErrorCode = keyof typeof LOGIN_ERRORS

export function loginErrorMessage(code: unknown): string | null {
  return typeof code === "string" && Object.hasOwn(LOGIN_ERRORS, code)
    ? LOGIN_ERRORS[code as LoginErrorCode]
    : null
}
