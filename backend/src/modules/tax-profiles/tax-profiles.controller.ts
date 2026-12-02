import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TaxProfilesService } from './tax-profiles.service';
import {
  CreateTaxProfileDto,
  TaxProfileQueryDto,
  UpdateTaxProfileDto,
} from './dto/tax-profile.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('tax-profiles')
@ApiBearerAuth()
@Controller('tax-profiles')
export class TaxProfilesController {
  constructor(private readonly taxProfiles: TaxProfilesService) {}

  @Get()
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'List tax profiles' })
  list(@Query() query: TaxProfileQueryDto) {
    return this.taxProfiles.list(query);
  }

  @Get(':id')
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'Tax profile detail' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.taxProfiles.getById(id);
  }

  @Post()
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Create tax profile' })
  create(@Body() dto: CreateTaxProfileDto) {
    return this.taxProfiles.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Update tax profile' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaxProfileDto) {
    return this.taxProfiles.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Delete tax profile (blocked when products use it)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.taxProfiles.remove(id);
  }
}
