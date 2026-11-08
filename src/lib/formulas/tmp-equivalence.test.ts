import { HyperFormula, CellError } from 'hyperformula';
import { it, expect } from 'vitest';
import workbook from '../workbook-data.json';
import { formulaRows } from './formula-rows';
import { createFormulaSheet } from './formula-engine';
const S: Record<string,string> = {base:'قیمت اجناس حتما بروز شود',closed:'سازه بدون پنجره ',win1:'سازه با پنجره یکطرفه',win2:'سازه با پنجره دوطرفه',cooling:'سرمایش',cover:'پوشش ',vent:'تهویه',heating:'گرمایش',mist:'مه پاش'};
it('matches', () => {
  let bad = 0, checked = 0;
  for (const spanWidth of [8, 9, 9.6]) for (const spans of [1,2,3,5,8]) for (const length of [20, 25, 30, 35, 40, 50, 70, 100]) for (const h of [3, 4.5])
  for (const [cover, temp, light, rise, alt] of [['پلاستیک',-14,50,3.8,550],['شیشه',-18,80,2.5,2300],['پلی کربنات',-20,40,6,100]] as const) {
    const engine = HyperFormula.buildFromSheets(structuredClone(workbook) as never, { licenseKey: 'gpl-v3' });
    const put = (sh: string, c: string, v: string|number) => engine.setCellContents(engine.simpleCellAddressFromString(c, engine.getSheetId(sh)!)!, [[v]]);
    const inp = { columnHeight: h, totalWidth: spans*spanWidth, length, spanWidth, effectiveHeight: 3, altitude: alt, light, temperatureRise: rise, heatingCover: cover, outsideTemperature: temp, burnerPower: 300000 };
    put(S.base!,'J21',h); put(S.base!,'K21',inp.totalWidth); put(S.base!,'L21',length); put(S.base!,'M21',spanWidth);
    put(S.cooling!,'L6',3); put(S.cooling!,'L7',alt); put(S.cooling!,'L8',light); put(S.cooling!,'L9',rise);
    put(S.heating!,'N5',cover); put(S.heating!,'N7',temp); put(S.heating!,'M11',300000);
    const sheet = createFormulaSheet(inp);
    for (const row of formulaRows) {
      const [sid, cell] = row.id.split('!');
      const v = engine.getCellValue(engine.simpleCellAddressFromString(cell!, engine.getSheetId(S[sid!]!)!)!);
      const old = v instanceof CellError ? 0 : typeof v === 'number' ? v : typeof v === 'boolean' ? (v?1:0) : 0;
      const now = sheet.read(row.id); checked++;
      if (Math.abs(old - now) > 1e-6 * Math.max(1, Math.abs(old))) { bad++; if (bad < 15) console.log(row.id, old, now, JSON.stringify(inp)); }
    }
    engine.destroy();
  }
  console.log('checked', checked, 'bad', bad);
  expect(bad).toBe(0);
});
