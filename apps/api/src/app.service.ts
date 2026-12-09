import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
  service: 'garage-api';
}

@Injectable()
export class AppService {
  getHealth(): HealthStatus {
    return { status: 'ok', service: 'garage-api' };
  }
}
