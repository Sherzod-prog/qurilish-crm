import { Module } from '@nestjs/common';
import {
  ApartmentsController,
  BlocksController,
  ProjectsController,
} from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  controllers: [ProjectsController, BlocksController, ApartmentsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
