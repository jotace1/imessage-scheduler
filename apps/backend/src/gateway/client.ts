import {
  sendResultSchema,
  statusResultSchema,
  systemInfoSchema,
  type SendRequest,
  type SendResult,
  type StatusRequest,
  type StatusResult,
  type SystemInfo,
} from "@scheduler/shared";

export interface GatewayClient {
  send(request: SendRequest): Promise<SendResult>;
  getStatus(request: StatusRequest): Promise<StatusResult>;
  health(): Promise<SystemInfo>;
}

export class HttpGatewayClient implements GatewayClient {
  constructor(private readonly baseUrl: string) {}

  async send(request: SendRequest): Promise<SendResult> {
    const response = await this.post("/send", request);
    return sendResultSchema.parse(response);
  }

  async getStatus(request: StatusRequest): Promise<StatusResult> {
    const response = await this.post("/status", request);
    return statusResultSchema.parse(response);
  }

  async health(): Promise<SystemInfo> {
    const response = await fetch(new URL("/health", this.baseUrl));
    if (!response.ok) throw new Error(`Gateway /health responded ${response.status}`);
    const payload = (await response.json()) as { mode?: string; statusTracking?: boolean };
    return systemInfoSchema.parse({
      gatewayMode: payload.mode,
      statusTracking: payload.statusTracking ?? true,
    });
  }

  private async post(path: string, body: unknown): Promise<unknown> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`Gateway ${path} responded ${response.status}`);
    }
    return response.json();
  }
}
