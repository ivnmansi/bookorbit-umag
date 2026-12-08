import { CSV_BOM, titleUsageCsvHeader, titleUsageCsvLine } from './title-usage-csv';

describe('title usage CSV', () => {
  it('starts with a UTF-8 BOM and a semicolon-separated Spanish header', () => {
    expect(titleUsageCsvHeader()).toBe(`${CSV_BOM}ID libro;Título;Consultas;Lectores distintos;Tiempo de lectura (min)\r\n`);
  });

  it('writes minutes with a decimal comma', () => {
    expect(titleUsageCsvLine({ bookId: 3, title: 'Cálculo I', sessions: 4, readers: 2, readingSeconds: 935 })).toBe('3;Cálculo I;4;2;15,6\r\n');
  });

  it('quotes separators, quotes and line breaks, and leaves a missing title empty', () => {
    expect(titleUsageCsvLine({ bookId: 1, title: 'Física; tomo "A"\nvol. 2', sessions: 1, readers: 1, readingSeconds: 60 })).toBe(
      '1;"Física; tomo ""A""\nvol. 2";1;1;1,0\r\n',
    );
    expect(titleUsageCsvLine({ bookId: 2, title: null, sessions: 1, readers: 1, readingSeconds: 0 })).toBe('2;;1;1;0,0\r\n');
  });

  it('neutralizes titles Excel would evaluate as formulas', () => {
    expect(titleUsageCsvLine({ bookId: 5, title: '=HYPERLINK("http://x")', sessions: 1, readers: 1, readingSeconds: 0 })).toBe(
      `5;"'=HYPERLINK(""http://x"")";1;1;0,0\r\n`,
    );
    expect(titleUsageCsvLine({ bookId: 6, title: '-Álgebra', sessions: 1, readers: 1, readingSeconds: 0 })).toBe(`6;"'-Álgebra";1;1;0,0\r\n`);
  });
});
