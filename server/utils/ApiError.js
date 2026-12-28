// An error that is safe to show to the client as { code, detail }.
class ApiError extends Error {
  constructor(status, code, detail) {
    super(detail);
    this.status = status;
    this.code = code;
  }
}

module.exports = ApiError;
