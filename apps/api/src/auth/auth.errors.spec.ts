import { AuthErrorCode, type ApiErrorBody } from "@wegrowhq/types";
import { AuthErrors } from "./auth.errors";

describe("AuthErrors", () => {
  it.each([
    ["emailAlreadyExists", AuthErrorCode.EMAIL_ALREADY_EXISTS],
    ["invalidCredentials", AuthErrorCode.INVALID_CREDENTIALS],
    ["invalidSession", AuthErrorCode.INVALID_SESSION],
    ["invalidResetToken", AuthErrorCode.INVALID_RESET_TOKEN],
    ["unauthorized", AuthErrorCode.UNAUTHORIZED],
  ] as const)("exposes stable code for %s", (factory, code) => {
    const error = AuthErrors[factory]();
    const body = error.getResponse() as ApiErrorBody;

    expect(body).toEqual({
      code,
      message: expect.any(String),
    });
  });
});
