import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  addMonthsToDateKey,
  getInitialCalendarCursor,
  getInitialDateKey,
  parseDateInput,
} from "./dateEditing";

describe("parseDateInput", () => {
  it("accepts YYYY-MM-DD", () => {
    expect(parseDateInput("2026-05-30")).toEqual({
      error: null,
      value: "2026-05-30",
    });
  });

  it("treats empty input as clear", () => {
    expect(parseDateInput("   ")).toEqual({
      error: null,
      value: null,
    });
  });

  it("rejects invalid formats", () => {
    expect(parseDateInput("2026/05/30")).toEqual({
      error: "YYYY-MM-DD 形式で入力してください。",
      value: null,
    });
  });

  it("rejects impossible dates", () => {
    expect(parseDateInput("2026-02-30")).toEqual({
      error: "存在する日付を入力してください。",
      value: null,
    });
  });
});

describe("date cursor helpers", () => {
  it("opens each populated field on its own date", () => {
    const dates = { startDate: "2026-12-30", dueDate: "2027-01-05" };
    expect(getInitialCalendarCursor("startDate", dates)).toBe(dates.startDate);
    expect(getInitialCalendarCursor("dueDate", dates)).toBe(dates.dueDate);
  });

  it("opens an empty due date on the start date even in a different month", () => {
    const dates = { startDate: "2027-01-05", dueDate: null };
    expect(getInitialCalendarCursor("dueDate", dates, new Date(2026, 11, 21)))
      .toBe("2027-01-05");
  });

  it("uses today if neither date has been set", () => {
    const dates = { startDate: null, dueDate: null };
    expect(getInitialCalendarCursor("dueDate", dates, new Date(2026, 11, 21)))
      .toBe("2026-12-21");
  });

  it("does not use the due date to initialize the start date", () => {
    const dates = { startDate: null, dueDate: "2027-01-05" };
    expect(getInitialCalendarCursor("startDate", dates, new Date(2026, 11, 21)))
      .toBe("2026-12-21");
  });

  it("initializes from existing date or today fallback", () => {
    expect(getInitialDateKey("2026-05-30")).toBe("2026-05-30");
    expect(getInitialDateKey(null, new Date(2026, 4, 30))).toBe("2026-05-30");
  });

  it("moves by days", () => {
    expect(addDaysToDateKey("2026-05-30", 1)).toBe("2026-05-31");
    expect(addDaysToDateKey("2026-05-30", -7)).toBe("2026-05-23");
  });

  it("moves by months", () => {
    expect(addMonthsToDateKey("2026-05-30", 1)).toBe("2026-06-30");
    expect(addMonthsToDateKey("2026-05-30", -1)).toBe("2026-04-30");
  });
});
