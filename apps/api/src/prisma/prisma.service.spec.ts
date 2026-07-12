import { Test, TestingModule } from "@nestjs/testing";
import { PrismaService } from "./prisma.service";

describe("PrismaService", () => {
  let service: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    service = module.get(PrismaService);
    jest.spyOn(service, "$connect").mockResolvedValue(undefined);
    jest.spyOn(service, "$disconnect").mockResolvedValue(undefined);
    jest.spyOn(service, "$queryRaw").mockResolvedValue([{ "?column?": 1 }]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("connects on module init", async () => {
    await service.onModuleInit();
    expect(service.$connect).toHaveBeenCalled();
  });

  it("disconnects on module destroy", async () => {
    await service.onModuleDestroy();
    expect(service.$disconnect).toHaveBeenCalled();
  });

  it("ping returns true when database responds", async () => {
    await expect(service.ping()).resolves.toBe(true);
    expect(service.$queryRaw).toHaveBeenCalled();
  });
});
