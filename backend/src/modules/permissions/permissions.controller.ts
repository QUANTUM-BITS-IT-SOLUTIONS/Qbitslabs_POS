import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service';
import { PermissionQueryDto } from './dto/permission.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('permissions')
@ApiBearerAuth()
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get()
  @RequirePermissions('permissions:read')
  @ApiOperation({ summary: 'List permissions (paged, filter by module)' })
  list(@Query() query: PermissionQueryDto) {
    return this.permissions.list(query);
  }

  @Get(':id')
  @RequirePermissions('permissions:read')
  @ApiOperation({ summary: 'Get permission by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissions.findOne(id);
  }
}
