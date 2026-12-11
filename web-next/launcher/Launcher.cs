// InvoiceEntry.exe - starts the bundled Next.js server (hidden) and opens the browser.
// Layout next to this exe:  node\node.exe   app\server.js   data\ (created)
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

static class Launcher
{
    const int Port = 3456;
    static readonly string Url = "http://localhost:" + Port + "/";

    [STAThread]
    static void Main()
    {
        ServicePointManager.DefaultConnectionLimit = 16;
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string node = Path.Combine(root, "node", "node.exe");
        string server = Path.Combine(root, "app", "server.js");

        if (IsRunning()) { Open(); return; }   // already running: just show it

        if (!File.Exists(node) || !File.Exists(server))
        {
            MessageBox.Show("Program files are missing. Please keep the whole Invoice Entry folder together.",
                "Invoice Entry", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }

        var psi = new ProcessStartInfo(node, "\"" + server + "\"")
        {
            WorkingDirectory = Path.Combine(root, "app"),
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden,
        };
        psi.EnvironmentVariables["PORT"] = Port.ToString();
        psi.EnvironmentVariables["HOSTNAME"] = "127.0.0.1";
        psi.EnvironmentVariables["NODE_ENV"] = "production";
        psi.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"] = "1";
        psi.EnvironmentVariables["INVOICE_DESKTOP"] = "1";
        psi.EnvironmentVariables["INVOICE_DATA_DIR"] = Path.Combine(root, "data");
        Process p = Process.Start(psi);

        for (int i = 0; i < 120; i++)   // wait up to ~60 s for the server
        {
            if (IsRunning()) { Open(); return; }
            if (p.HasExited) break;
            Thread.Sleep(500);
        }
        if (IsRunning()) { Open(); return; }
        MessageBox.Show("Invoice Entry could not start. Port " + Port + " may be in use by another program.",
            "Invoice Entry", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }

    static bool IsRunning()
    {
        try
        {
            var req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + Port + "/api/settings");
            req.Proxy = null;          // no proxy lookup for localhost (it can take seconds)
            req.KeepAlive = false;     // don't leave half-open connections in the pool
            req.Timeout = 2000;
            req.ReadWriteTimeout = 2000;
            using (var res = (HttpWebResponse)req.GetResponse())
            using (var r = new StreamReader(res.GetResponseStream()))
                return r.ReadToEnd().Contains("\"desktop\":true");
        }
        catch { return false; }
    }

    static void Open() { Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true }); }
}
