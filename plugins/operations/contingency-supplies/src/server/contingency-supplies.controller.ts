import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import {
  PERMISSIONS,
  Permissions,
  type AuthenticatedRequest,
} from "@eops/security";
import {
  CancelContingencyCallDto,
  CloseContingencyCallDto,
  ContingencyQueryDto,
  CreateContingencyCallDto,
  CreateCriticalSupplyDto,
  DashboardQueryDto,
  DispatchContingencyCallDto,
  RecordCriticalSupplyMovementDto,
  ReferencesQueryDto,
  ReserveQueryDto,
  RestoreContingencyCallDto,
  SupplyQueryDto,
  SwapUrnaDto,
  TriageContingencyCallDto,
  UpdateContingencyCallDto,
  UpdateCriticalSupplyDto,
  UpsertCriticalSupplyStockDto,
} from "./dto/contingency-supplies.dto";
import { ContingencySuppliesService } from "./contingency-supplies.service";

@Permissions(PERMISSIONS.contingency.read)
@Controller("contingency-supplies")
export class ContingencySuppliesController {
  constructor(private readonly service: ContingencySuppliesService) {}

  @Get("dashboard")
  dashboard(
    @Query() query: DashboardQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.dashboard(query, request.user.permissions);
  }

  @Get("references")
  references(
    @Query() query: ReferencesQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.references(query, request.user.permissions);
  }

  @Get("reserves")
  reserves(
    @Query() query: ReserveQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.reserves(query, request.user.permissions);
  }

  @Get("supplies")
  listSupplies(
    @Query() query: SupplyQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.listSupplies(query, request.user.permissions);
  }

  @Permissions(PERMISSIONS.contingency.supplies)
  @Post("supplies")
  createSupply(
    @Body() dto: CreateCriticalSupplyDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.createSupply(dto, request.user.permissions);
  }

  @Permissions(PERMISSIONS.contingency.supplies)
  @Patch("supplies/:id")
  updateSupply(
    @Param("id") id: string,
    @Body() dto: UpdateCriticalSupplyDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.updateSupply(id, dto, request.user.permissions);
  }

  @Permissions(PERMISSIONS.contingency.supplies)
  @Post("supplies/:id/stock")
  upsertStock(
    @Param("id") id: string,
    @Body() dto: UpsertCriticalSupplyStockDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.upsertStock(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.supplies)
  @Post("supplies/:id/movements")
  recordMovement(
    @Param("id") id: string,
    @Body() dto: RecordCriticalSupplyMovementDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.recordMovement(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Get("calls")
  list(@Query() query: ContingencyQueryDto, @Req() request: AuthenticatedRequest) {
    return this.service.list(query, request.user.permissions);
  }

  @Get("calls/:id")
  detail(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    return this.service.findOne(id, request.user.permissions);
  }

  @Permissions(PERMISSIONS.contingency.create)
  @Post("calls")
  create(
    @Body() dto: CreateContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.create(
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.create)
  @Patch("calls/:id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.update(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.triage)
  @Post("calls/:id/triage")
  triage(
    @Param("id") id: string,
    @Body() dto: TriageContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.triage(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.dispatch)
  @Post("calls/:id/dispatch")
  dispatch(
    @Param("id") id: string,
    @Body() dto: DispatchContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.dispatch(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.dispatch)
  @Post("calls/:id/swap")
  swap(
    @Param("id") id: string,
    @Body() dto: SwapUrnaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.swap(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.close)
  @Post("calls/:id/restore")
  restore(
    @Param("id") id: string,
    @Body() dto: RestoreContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.restore(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.close)
  @Post("calls/:id/close")
  close(
    @Param("id") id: string,
    @Body() dto: CloseContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.close(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }

  @Permissions(PERMISSIONS.contingency.close)
  @Post("calls/:id/cancel")
  cancel(
    @Param("id") id: string,
    @Body() dto: CancelContingencyCallDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.cancel(
      id,
      dto,
      request.user.id,
      request.user.permissions,
    );
  }
}
