import type { SendRequest, SendResult, StatusRequest, StatusResult } from "@scheduler/shared";

export interface Gateway {
  send(request: SendRequest): Promise<SendResult>;
  getStatus(request: StatusRequest): Promise<StatusResult>;
}
