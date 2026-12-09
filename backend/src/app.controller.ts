import { Controller, Get } from "@nestjs/common";

@Controller()
export class AppController {
  // A quick "is the server alive" check

  @Get('health')
  health(){
    return {status : 'ok', time: new Date().toISOString()}
  }
}
