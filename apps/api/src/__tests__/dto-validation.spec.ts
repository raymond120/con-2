import { validate } from "class-validator";
import { plainToInstance } from "class-transformer";
import { PatchCustomerDto } from "../modules/customers/customers.controller";
import { PriorityDto, TransitionDto } from "../modules/tickets/tickets.controller";

describe("DTO enum validation", () => {
  it("rejects invalid ticket status values", async () => {
    const dto = plainToInstance(TransitionDto, { to: "NOT_A_STATUS" });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === "to")).toBe(true);
  });

  it("accepts valid ticket status values", async () => {
    const dto = plainToInstance(TransitionDto, { to: "READY_TO_DISPATCH" });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it("rejects invalid priority values", async () => {
    const dto = plainToInstance(PriorityDto, { priority: "VERY_IMPORTANT" });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === "priority")).toBe(true);
  });

  it("rejects invalid customer language and status values", async () => {
    const dto = plainToInstance(PatchCustomerDto, { language: "fr", status: "DELETED" });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(expect.arrayContaining(["language", "status"]));
  });

  it("accepts valid customer language and status values", async () => {
    const dto = plainToInstance(PatchCustomerDto, { language: "ar", status: "ACTIVE" });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});
