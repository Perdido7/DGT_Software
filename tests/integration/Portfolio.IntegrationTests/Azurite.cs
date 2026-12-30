using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using Azure.Data.Tables;
using Azure.Storage.Blobs;
using Portfolio.IntegrationTests;

[assembly: AssemblyFixture(typeof(Azurite))]

namespace Portfolio.IntegrationTests;

/// <summary>
/// One Azurite emulator for the whole run, started through npx on free ports. Set AZURITE_TABLE_CONNECTION to a full
/// connection string (tables and blobs) to use a running one instead.
/// </summary>
public sealed class Azurite : IAsyncLifetime
{
    // The published key of the emulator, not a secret.
    private const string EmulatorKey = "Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==";

    private Process? _process;

    public string ConnectionString { get; private set; } = Environment.GetEnvironmentVariable("AZURITE_TABLE_CONNECTION") ?? "";

    public TableClient Table => new(ConnectionString, "Analytics");

    public BlobContainerClient KeyContainer => new(ConnectionString, "dataprotection");

    public async ValueTask InitializeAsync()
    {
        if (ConnectionString.Length > 0)
        {
            return;
        }

        var (blobPort, queuePort, tablePort) = (GetFreePort(), GetFreePort(), GetFreePort());
        _process = Process.Start(new ProcessStartInfo("npx")
        {
            ArgumentList =
            {
                "-y", "azurite@3.38.0", "--silent", "--skipApiVersionCheck", "--inMemoryPersistence",
                "--blobPort", $"{blobPort}", "--queuePort", $"{queuePort}", "--tablePort", $"{tablePort}"
            },
            WorkingDirectory = Path.GetTempPath()
        });
        ConnectionString =
            $"DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey={EmulatorKey};" +
            $"BlobEndpoint=http://127.0.0.1:{blobPort}/devstoreaccount1;TableEndpoint=http://127.0.0.1:{tablePort}/devstoreaccount1;";

        await WaitForPortAsync(blobPort);
        await WaitForPortAsync(tablePort);
    }

    /// <summary>Gives a test an empty storage account. Tests that use storage therefore run one after another.</summary>
    public async Task ResetAsync()
    {
        await Table.DeleteAsync();
        await KeyContainer.DeleteIfExistsAsync();
    }

    public async Task<List<TableEntity>> ReadRowsAsync(string prefix) =>
    [
        .. (await Table.QueryAsync<TableEntity>().ToListAsync()).Where(row => row.RowKey.StartsWith(prefix, StringComparison.Ordinal))
    ];

    public ValueTask DisposeAsync()
    {
        _process?.Kill(entireProcessTree: true);
        _process?.Dispose();
        return ValueTask.CompletedTask;
    }

    private static async Task WaitForPortAsync(int port)
    {
        // The first run downloads the package.
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(3));
        while (true)
        {
            try
            {
                using var client = new TcpClient();
                await client.ConnectAsync(IPAddress.Loopback, port, timeout.Token);
                return;
            }
            catch (SocketException)
            {
                await Task.Delay(200, timeout.Token);
            }
        }
    }

    private static int GetFreePort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }
}

[CollectionDefinition(Name)]
public sealed class StorageTests
{
    public const string Name = "Tests that share the storage emulator";
}
