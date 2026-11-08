import { HyperFormula } from 'hyperformula';
import { it } from 'vitest';
import workbook from '/dev-server/src/lib/workbook-data.json';
it('d', () => {
  const e = HyperFormula.buildFromSheets(structuredClone(workbook) as never, { licenseKey: 'gpl-v3' });
  for (const [sh, c] of [['پوشش ','C3'],['سرمایش','I2'],['سرمایش','L22'],['پوشش ','H4'],['پوشش ','L15'],['سرمایش','K20']]) {
    console.log(sh, c, JSON.stringify(e.getCellValue(e.simpleCellAddressFromString(c!, e.getSheetId(sh!)!)!)), e.getCellFormula(e.simpleCellAddressFromString(c!, e.getSheetId(sh!)!)!));
  }
  console.log(e.getSheetNames());
});
