using Portfolio.Api.Admin;

namespace Portfolio.UnitTests;

public class CsvExportTests
{
    [Theory]
    [InlineData("linkedin", "linkedin")]
    [InlineData("/work/this-platform", "/work/this-platform")]
    [InlineData("=1+1", "'=1+1")]
    [InlineData("+1", "'+1")]
    [InlineData("-1", "'-1")]
    [InlineData("@SUM(A1)", "'@SUM(A1)")]
    [InlineData("\t=1", "'\t=1")]
    [InlineData("=HYPERLINK(\"http://x\",\"y\")", "\"'=HYPERLINK(\"\"http://x\"\",\"\"y\"\")\"")]
    [InlineData("a,b", "\"a,b\"")]
    [InlineData("a\nb", "\"a\nb\"")]
    [InlineData("", "")]
    public void Neutralizes_formulas_and_quotes(string value, string expected) =>
        Assert.Equal(expected, CsvExport.Field(value));

    [Fact]
    public void Writes_header_and_rows() => Assert.Equal(
        "date,dimension,key,count\r\n2026-12-30,page,/,3\r\n",
        CsvExport.Write([new(new DateOnly(2026, 12, 30), "page", "/", 3)]));
}
