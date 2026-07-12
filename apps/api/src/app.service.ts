import { Injectable } from "@nestjs/common";

@Injectable()
export class AppService {
  getRoot() {
    return {
      service: "wegrowhq-api",
      message: "WeGrowHQ API is running",
      docs: "/health",
    };
  }
}
