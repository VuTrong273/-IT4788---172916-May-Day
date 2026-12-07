import { formatInsuranceDateInput, insuranceDateFromIso, insuranceDateInputError, insuranceDateToIso } from "../../../src/features/doctor/patient-form";

describe("Vietnamese insurance date input", () => {
  it("adds separators after day and month", () => {
    expect(formatInsuranceDateInput("31")).toBe("31/");
    expect(formatInsuranceDateInput("3112")).toBe("31/12/");
    expect(formatInsuranceDateInput("31122027")).toBe("31/12/2027");
  });

  it("accepts pasted dates and limits input to eight digits", () => {
    expect(formatInsuranceDateInput("29-02-2028")).toBe("29/02/2028");
    expect(formatInsuranceDateInput("2028-02-29")).toBe("29/02/2028");
    expect(formatInsuranceDateInput("31122027123")).toBe("31/12/2027");
  });

  it("removes the previous digit when deleting an automatic separator", () => {
    expect(formatInsuranceDateInput("31", "31/")).toBe("3");
    expect(formatInsuranceDateInput("31/12", "31/12/")).toBe("31/1");
  });

  it("converts between display and backend date formats", () => {
    expect(insuranceDateToIso("31/12/2027")).toBe("2027-12-31");
    expect(insuranceDateFromIso("2027-12-31")).toBe("31/12/2027");
    expect(insuranceDateToIso("31/12/")).toBe("31/12/");
  });

  it("enforces day and month bounds as each segment is completed", () => {
    expect(insuranceDateInputError("00/")).toBe("Ngày phải từ 01 đến 31.");
    expect(insuranceDateInputError("32/12/")).toBe("Ngày phải từ 01 đến 31.");
    expect(insuranceDateInputError("31/00/")).toBe("Tháng phải từ 01 đến 12.");
    expect(insuranceDateInputError("31/13/")).toBe("Tháng phải từ 01 đến 12.");
    expect(insuranceDateInputError("31/12/")).toBeUndefined();
  });

  it("checks actual month length and leap years", () => {
    expect(insuranceDateInputError("31/04/2027")).toContain("30 ngày");
    expect(insuranceDateInputError("29/02/2027")).toContain("28 ngày");
    expect(insuranceDateInputError("29/02/2028")).toBeUndefined();
    expect(insuranceDateInputError("01/01/0000")).toContain("Năm");
  });
});
