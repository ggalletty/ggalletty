export enum HttpStatusCode {
  OK = 200,
  NOT_MODIFIED = 304,
  FORBIDDEN = 403,
  UNPROCESSABLE_ENTITY = 422,
  SERVICE_UNAVAILABLE = 503,
}

export type HttpResponse<T = any> = {
  statusCode: HttpStatusCode;
  body?: T;
};

export type BinaryHttpResponse = {
  statusCode: number;
  contentType?: string;
  data?: Buffer;
};

export interface IHttpClient {
  get: <R = any>(
    url: string,
    headers?: Record<string, string>
  ) => Promise<HttpResponse<R>>;
  post?: <R = any>(
    url: string,
    payload: unknown,
    headers?: Record<string, string>
  ) => Promise<HttpResponse<R>>;
  getBinary?: (
    url: string,
    headers?: Record<string, string>
  ) => Promise<BinaryHttpResponse>;
}
