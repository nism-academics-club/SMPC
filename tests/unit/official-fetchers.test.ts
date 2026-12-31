import { afterEach, describe, expect, it, vi } from "vitest";
import { runFetcher } from "@/lib/fetchers";
import {
  findReleases,
  officialFetchers,
  parseCredit,
  parseFxReserves,
  parseGsec10y,
  parseLaf,
  parseM3,
  parseReserveRatio,
  parseWacr,
  tableRows,
  toNumber,
} from "@/lib/official-fetchers";

// Values and field names below are copied from the live sources in December
// 2026. The HTML around RBI's numbers is a reconstruction.

const NOW = new Date("2026-12-31T15:30:00Z");

const row = (...cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const table = (...rows: string[]) => `<table>${rows.join("")}</table>`;

/** Answers each request with the first route whose key is part of the URL. */
function mockFetch(routes: Record<string, unknown>) {
  const mock = vi.fn(async (input: string) => {
    const key = Object.keys(routes).find((k) => input.includes(k));
    if (!key) return new Response("not found", { status: 404 });
    const body = routes[key];
    if (body instanceof Response) return body.clone();
    return typeof body === "string" ? new Response(body) : Response.json(body);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

const mospi = (data: unknown[]) => ({ data, meta_data: { page: 1 }, msg: "Data fetched successfully", statusCode: true });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("toNumber", () => {
  it("reads Indian digit grouping and signs, and rejects anything else", () => {
    expect(toNumber("8,08,562.32")).toBe(808562.32);
    expect(toNumber("-28,064.80")).toBe(-28064.8);
    expect(toNumber("−802")).toBe(-802);
    for (const bad of ["-", "", "4.30-5.75", null, undefined, Number.NaN]) expect(toNumber(bad)).toBeNull();
  });
});

describe("MoSPI", () => {
  const cpiRow = (month: string, sector: string, inflation: string | null, division = "CPI (General)") => ({
    base_year: "2024", series: "Current", year: "2026", month, state: "All India", sector, division,
    group: null, class: null, sub_class: null, item: null, code: null, index: "110.43", inflation, imputation: null,
  });

  it("takes the combined all-India headline of the latest month", async () => {
    mockFetch({
      "month_code=11&": mospi([cpiRow("November", "Rural", "6.74"), cpiRow("November", "Urban", "5.46"), cpiRow("November", "Combined", "6.17")]),
      "month_code=10&": mospi([cpiRow("October", "Combined", "5.90"), cpiRow("October", "Combined", "9.99", "Food and beverages")]),
      "month_code=9&": mospi([]),
    });
    expect(await officialFetchers["mospi-cpi"](NOW)).toMatchObject({ value: "6.17", asOf: "Nov 2026 print, MoSPI" });
  });

  it("asks for the previous year's months in January", async () => {
    const mock = mockFetch({ "month_code=": mospi([cpiRow("December", "Combined", "6.40")]) });
    await officialFetchers["mospi-cpi"](new Date("2027-01-13T15:30:00Z"));
    const asked = mock.mock.calls.map(([url]) => new URL(url).searchParams);
    expect(asked.map((p) => `${p.get("year")}-${p.get("month_code")}`)).toEqual(["2026-12", "2026-11", "2026-10"]);
  });

  it("fails rather than fall back to an older month when one request fails", async () => {
    mockFetch({
      "month_code=11&": new Response("", { status: 502 }),
      "month_code=": mospi([cpiRow("October", "Combined", "5.90")]),
    });
    await expect(officialFetchers["mospi-cpi"](NOW)).rejects.toThrow("MoSPI answered HTTP 502");
  });

  it("rejects missing and implausible inflation", async () => {
    mockFetch({ getCPIData: mospi([]) });
    await expect(officialFetchers["mospi-cpi"](NOW)).rejects.toThrow("not found");
    mockFetch({ getCPIData: mospi([cpiRow("November", "Combined", "110.43")]) });
    await expect(officialFetchers["mospi-cpi"](NOW)).rejects.toThrow("plausible range");
  });

  it("reads the latest IIP growth whatever the row order", async () => {
    const iip = (month: string, growth_rate: string) => ({
      base_year: "2022-23", year: 2026, month, type: "General", category: "General", sub_category: "", index: "117.8", growth_rate,
    });
    mockFetch({ getIipData: mospi([iip("October", "14.2"), iip("November", "2.8"), iip("January", "4.1")]) });
    expect(await officialFetchers["mospi-iip"](NOW)).toMatchObject({ value: "2.8", asOf: "Nov 2026, MoSPI (2022-23 base)" });
  });

  it("reads constant-price GDP growth of the latest quarter", async () => {
    const gdp = (year: string, quarter: string, constant_price: string | null) => ({
      base_year: "2022-23", series: "Current", year, indicator: "GDP Growth Rate", frequency: "Quarterly",
      revision: null, quarter, current_price: "10.3", constant_price, unit: "%",
    });
    mockFetch({ getNASData: mospi([gdp("2026-27", "Q1", "7.8"), gdp("2026-27", "Q2", null), gdp("2025-26", "Q4", "7.1")]) });
    expect(await officialFetchers["mospi-gdp"]()).toMatchObject({ value: "7.8", asOf: "Q1 FY2026-27, NSO quarterly estimate" });
  });

  it("rejects an answer that isn't the documented JSON", async () => {
    mockFetch({ getNASData: "<html>Maintenance</html>" });
    await expect(officialFetchers["mospi-gdp"]()).rejects.toThrow("did not answer with JSON");
    mockFetch({ getNASData: { statusCode: false, message: "Invalid request body" } });
    await expect(officialFetchers["mospi-gdp"]()).rejects.toThrow("unexpected format");
  });
});

describe("IMF", () => {
  const body = { values: { NGDP_RPCH: { IND: { "2025": 7.8, "2026": 7, "2027": 7.1 } } } };

  it("uses the current Indian fiscal year", async () => {
    mockFetch({ NGDP_RPCH: body });
    expect(await officialFetchers["imf-gdp-forecast"](NOW)).toMatchObject({ value: "7.0", asOf: "IMF WEO, FY2026-27 projection" });
    expect((await officialFetchers["imf-gdp-forecast"](new Date("2027-03-31T00:00:00Z"))).value).toBe("7.0");
    expect((await officialFetchers["imf-gdp-forecast"](new Date("2027-04-01T00:00:00Z"))).value).toBe("7.1");
  });

  it("fails when India is missing", async () => {
    mockFetch({ NGDP_RPCH: { values: {} } });
    await expect(officialFetchers["imf-gdp-forecast"](NOW)).rejects.toThrow("not found");
  });
});

describe("RBI homepage", () => {
  const html = table(
    row("Policy Repo Rate", ": 6.00%"),
    row("CRR", ": 3.00%"),
    row("SLR", ": 18.00%"),
    row("6.53% GS 2031", ": 7.1442% #"),
    row("6.94% GS 2036&nbsp;", ": 7.2699% #"),
    row("7.06% GS 2041", ": 7.4327% #"),
  ) + "<p># as on December 30, 2026</p>";

  it("reads the reserve ratios", () => {
    expect(parseReserveRatio(html, "CRR").value).toBe("3.00");
    expect(parseReserveRatio(html, "SLR").value).toBe("18.00");
    expect(() => parseReserveRatio("CRR : 45.00%", "CRR")).toThrow("plausible range");
    expect(() => parseReserveRatio("<p>Maintenance</p>", "SLR")).toThrow("not found");
  });

  it("reads the yield of the bond closest to ten years", () => {
    expect(parseGsec10y(html, NOW)).toMatchObject({ value: "7.27", asOf: "RBI homepage · December 30, 2026" });
    expect(parseGsec10y(html, new Date("2027-02-01T00:00:00Z")).value).toBe("7.27");
    expect(() => parseGsec10y(html, new Date("2029-02-01T00:00:00Z"))).toThrow("ten years");
  });
});

describe("RBI press releases", () => {
  const link = (id: number, title: string) => `<a class='link2' href=BS_PressReleaseDisplay.aspx?prid=${id}>${title}</a>`;
  const list = [
    link(64153, "Result of the Overnight Variable Rate Repo auction"),
    link(64146, "Money Market Operations as on December 07, 2026"),
    link(64152, "Money Market Operations as on December 08, 2026"),
    link(64124, "Reserve Bank of India – Bulletin Weekly Statistical Supplement – Extract"),
  ].join("");

  const moneyMarket = (date: string, call = ["14,957.57", "5.57", "4.30-5.75"], net = "-28,064.80") =>
    `<b>Money Market Operations as on ${date}</b>` +
    table(
      row("A. Overnight Segment (I+II+III+IV)", "8,08,562.32", "5.58", "4.00-7.50"),
      row("I. Call Money", ...call),
      row("E. Net liquidity injected from outstanding operations [injection (+)/absorption (-)]*", "", "", "", "12,782.20"),
      row("F. Net liquidity injected (outstanding including today&#39;s operations) [injection (+)/absorption (-)]*", "", "", "", net, ""),
    );

  const wss = table(
    row("<b>2. Foreign Exchange Reserves*</b>"),
    row("Item", "As on December 18, 2026", "Variation over"),
    row("1 Total Reserves", "6471516", "700869", "-18716", "-1173", "-82345", "9762", "275161", "7551"),
    row("4. Scheduled Commercial Banks - Business in India"),
    row("Item", "Outstanding as on Dec. 15, 2026", "Variation over"),
    row("7a Bank Credit", "23543536", "55096", "1451400", "2183639", "2108491", "3848164"),
    row("7a.2 Non-food credit", "23407081", "56548", "1403981", "2117455", "2076848", "3795658"),
    row("6. Money Stock: Components and Sources"),
    row("M3", "31453126", "33584513", "-339511", "-1.00", "1771751", "6.49", "2131388", "6.78", "2468333", "9.28", "4526173", "15.58"),
  );

  it("finds releases of one kind, newest first", () => {
    expect(findReleases(list, { title: /^Money Market Operations as on / })).toEqual([
      "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=64152",
      "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=64146",
    ]);
  });

  it("reads rows without end tags and inside nested tables", () => {
    expect(tableRows("<table><tr><td><table><tr><td>M3<td>1<td>&nbsp;<td>2</table>")).toEqual([[], ["M3", "1", "2"]]);
  });

  it("shows absorbed liquidity as a surplus in lakh crore", () => {
    expect(parseLaf(moneyMarket("December 01, 2026"))).toMatchObject({
      value: "0.28",
      asOf: "RBI Money Market Operations · December 01, 2026",
      note: expect.stringContaining("net surplus of ₹0.28 lakh crore"),
    });
    expect(parseLaf(moneyMarket("December 01, 2026", undefined, "1,20,000.00"))).toMatchObject({
      value: "-1.20",
      note: expect.stringContaining("net deficit of ₹1.20 lakh crore"),
    });
    expect(() => parseLaf("<table></table>")).toThrow("not found");
  });

  it("reads the call money rate, not the volume or another segment", () => {
    expect(parseWacr(moneyMarket("December 01, 2026"))?.value).toBe("5.57");
    expect(parseWacr(moneyMarket("December 06, 2026", ["0.00", "-", "-"]))).toBeNull();
    expect(() => parseWacr("<table></table>")).toThrow("not found");
  });

  it("goes back a day when no call money was traded", async () => {
    mockFetch({
      "prid=64152": moneyMarket("December 08, 2026", ["0.00", "-", "-"]),
      "prid=64146": moneyMarket("December 07, 2026"),
      "BS_PressReleaseDisplay.aspx": list,
    });
    expect(await officialFetchers["rbi-wacr"]()).toMatchObject({ value: "5.57", asOf: expect.stringContaining("December 07") });
  });

  it("reads reserves, credit and M3 from the weekly supplement", () => {
    expect(parseFxReserves(wss)).toMatchObject({ value: "700.87", asOf: "RBI WSS, week ended December 18, 2026" });
    expect(parseCredit(wss)).toMatchObject({ value: "19.4", asOf: "RBI WSS, fortnight ended Dec 15, 2026" });
    expect(parseM3(wss)).toMatchObject({ value: "15.6", asOf: "RBI WSS, fortnight ended Dec 15, 2026" });
  });

  it("rejects a supplement whose columns changed", () => {
    expect(() => parseCredit(wss.replace("<td>56548</td>", ""))).toThrow("not found");
    expect(() => parseM3(wss.replace("<td>-1.00</td>", ""))).toThrow("not found");
    expect(() => parseM3(wss.replace("15.58", "9.28"))).toThrow("does not match");
    expect(() => parseFxReserves(wss.replace("<td>6471516</td>", ""))).toThrow("plausible range");
  });

  it("shares requests between cards that read the same page", async () => {
    const mock = mockFetch({ "prid=64124": wss, "BS_PressReleaseDisplay.aspx": list });
    const values = await Promise.all((["rbi-fx-reserves", "rbi-credit", "rbi-m3"] as const).map((tag) => runFetcher(tag)));
    expect(values.map((v) => v?.value)).toEqual(["700.87", "19.4", "15.6"]);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("says so when RBI has listed no release yet this month", async () => {
    mockFetch({ "BS_PressReleaseDisplay.aspx": "<html></html>" });
    await expect(officialFetchers["rbi-laf"]()).rejects.toThrow("not listed a Money Market Operations release yet");
  });
});
