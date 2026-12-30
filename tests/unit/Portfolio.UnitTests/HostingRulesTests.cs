using System.Net;
using System.Security.Claims;
using Portfolio.Api.Admin;
using Portfolio.Api.Analytics;
using Portfolio.Api.Hosting;

namespace Portfolio.UnitTests;

public class HostingRulesTests
{
    private const string AdminObjectId = "1f0c5a52-6c3e-4a5e-9a55-0d7f3f1d2c11";

    [Theory]
    [InlineData(null, true)]
    [InlineData("", true)]
    [InlineData("LinkedInBot/1.0", true)]
    [InlineData("Mozilla/5.0 HeadlessChrome/140.0", true)]
    [InlineData("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36", false)]
    public void Recognizes_bots(string? userAgent, bool expected)
    {
        var options = new AnalyticsOptions { BotUserAgents = ["bot", "headless"] };

        Assert.Equal(expected, BotFilter.IsBot(userAgent, options));
        Assert.False(BotFilter.IsBot(userAgent, new AnalyticsOptions { FilterBots = false }));
    }

    [Theory]
    [InlineData("203.0.113.7", "::ffff:203.0.113.7", true)]
    [InlineData("203.0.113.7", "203.0.113.8", false)]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:2:ffff::9", true)]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:3::1", false)]
    public void Groups_clients_by_address_or_ipv6_network(string first, string second, bool isSameClient) => Assert.Equal(
        isSameClient,
        RateLimiting.ClientKey(IPAddress.Parse(first)) == RateLimiting.ClientKey(IPAddress.Parse(second)));

    [Theory]
    [InlineData("roles", "Analytics.Admin", true)]
    [InlineData("roles", "Analytics.Reader", false)]
    [InlineData("oid", "1F0C5A52-6C3E-4A5E-9A55-0D7F3F1D2C11", true)]
    [InlineData("oid", "00000000-0000-0000-0000-000000000001", false)]
    [InlineData("oid", "", false)]
    [InlineData("sub", AdminObjectId, false)]
    public void Admin_needs_the_role_or_a_listed_object_id(string claim, string value, bool expected)
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([new Claim(claim, value)], "test"));

        Assert.Equal(expected, AdminAuthentication.IsAdmin(user, [AdminObjectId, ""]));
    }
}
