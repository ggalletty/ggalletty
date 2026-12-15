import fetch from "node-fetch";
import type {
  BinaryHttpResponse,
  HttpResponse,
  IHttpClient,
} from "../interface/http-client.js";

export class FetchHttpClient implements IHttpClient {
  public async get<R = any>(
    url: string,
    headers?: Record<string, string>
  ): Promise<HttpResponse<R>> {
    const res = await fetch(url, { headers });
    const body = await this.safeJson<R>(res);
    return { statusCode: res.status, body };
  }

  public async post<R = any>(
    url: string,
    payload: unknown,
    headers?: Record<string, string>
  ): Promise<HttpResponse<R>> {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(payload),
    });
    const body = await this.safeJson<R>(res);
    return { statusCode: res.status, body };
  }

  public async getBinary(
    url: string,
    headers?: Record<string, string>
  ): Promise<BinaryHttpResponse> {
    const res = await fetch(url, { headers });
    const contentType = res.headers.get("content-type") ?? undefined;
    if (!res.ok) {
      return { statusCode: res.status, contentType };
    }
    const arrayBuffer = await res.arrayBuffer();
    return {
      statusCode: res.status,
      contentType,
      data: Buffer.from(arrayBuffer),
    };
  }

  private async safeJson<R>(res: Awaited<ReturnType<typeof fetch>>): Promise<R | undefined> {
    try {
      return (await res.json()) as R;
    } catch {
      return undefined;
    }
  }
}
