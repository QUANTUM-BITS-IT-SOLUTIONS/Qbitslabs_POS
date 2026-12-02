import { Body, Controller, Delete, Get, Param, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { SettingQueryDto, UpdateSettingDto } from './dto/settings.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @RequirePermissions('settings:read')
  @ApiOperation({ summary: 'List application settings (paged, filterable)' })
  list(@Query() q: SettingQueryDto) {
    return this.settings.list(q);
  }

  @Get(':key')
  @RequirePermissions('settings:read')
  @ApiOperation({ summary: 'Get a single setting by key (scope resolution: exact → global)' })
  get(
    @Param('key') key: string,
    @Query('scope') scope?: string,
    @Query('scopeId') scopeId?: string,
  ) {
    return this.settings.get(key, scope, scopeId);
  }

  @Put(':key')
  @RequirePermissions('settings:write')
  @ApiOperation({ summary: 'Upsert a setting (key is unique; scope/scopeId stored on row)' })
  upsert(@Param('key') key: string, @Body() dto: UpdateSettingDto) {
    return this.settings.upsert(key, dto);
  }

  @Delete(':key')
  @RequirePermissions('settings:write')
  @ApiOperation({ summary: 'Delete a setting by key' })
  remove(@Param('key') key: string) {
    return this.settings.remove(key);
  }
}
