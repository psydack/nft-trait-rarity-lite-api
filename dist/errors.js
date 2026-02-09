"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiError = void 0;
exports.toApiError = toApiError;
class ApiError extends Error {
    code;
    statusCode;
    details;
    constructor(code, statusCode, message, details) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
    }
}
exports.ApiError = ApiError;
function toApiError(err) {
    if (err instanceof ApiError) {
        return err;
    }
    return new ApiError('INTERNAL', 500, 'Internal server error');
}
