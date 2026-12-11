INVOICE ENTRY - How to use
==========================

Start:  double-click InvoiceEntry.exe   (nothing else to install)
        Your web browser opens the app at  http://localhost:3456
Stop:   click "Close app" at the bottom of the left menu, then close the browser tab.
        Closing only the browser tab leaves the program running in the background;
        double-clicking InvoiceEntry.exe again just reopens the page.

1. First time: the Settings page opens. Type Company name and Financial year, click Save settings.
2. Choose Sales, Purchase or Expenses on the left:
      type the Month (1-12)  -> press Enter
      type the RM Amount     -> press Enter   (invoice saved, ready for the next one)
   To remove a wrong entry, hover over it and click the bin icon, then Delete.
3. Report shows each month's Sales, Purchase and Expenses with totals.
   "Download for Excel" saves the report as a file Excel can open.

Your data
---------
Saved in the "data" folder here (data\invoice-data.json), created the first time you save.
- Keep the whole InvoiceEntry folder together (the exe needs the "app" and "node" folders).
- To back up, copy the "data" folder somewhere safe.
- Put this folder somewhere you can write to (e.g. Documents or Desktop), not C:\Program Files.

Invoices are kept per financial year: change the Financial year in Settings to start a new year;
change it back to see the old year again.

The app only accepts connections from this computer.
Windows may show "Windows protected your PC" the first time (the program is not signed):
click "More info" then "Run anyway".
