import { Tile, Button } from "@carbon/react";
import { Download, CheckCircle, RefreshCw } from "lucide-react";
import { useState, useContext } from "react";
import { useToast } from "@/hooks/use-toast";
import { QuickTestContext, QUICK_TEST_LIMIT } from "@/hooks/use-seo-context";

export default function ExportTab() {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const { quickTest } = useContext(QuickTestContext);

  const handleExport = async () => {
    setDownloading(true);
    try {
      const exportUrl = quickTest ? `/api/seo-tools/export?limit=${QUICK_TEST_LIMIT}` : "/api/seo-tools/export";
      const response = await fetch(exportUrl);
      if (!response.ok) throw new Error("Export failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `seo-report-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({ title: "Export Complete", description: "SEO report downloaded successfully." });
    } catch {
      toast({ title: "Export Failed", description: "Could not generate the report.", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Tile>
        <h4 className="section-title">SEO Report Export</h4>
        <p className="section-description">Download a comprehensive CSV report of all product SEO scores and metrics.</p>
        <div className="space-y-4">
          <div className="text-sm">
            <div className="font-medium mb-2">Report includes:</div>
            <ul style={{ listStyle: 'none', padding: 0 }}>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> SEO grade and score per product (A-F)</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Title, description, image, handle, and content scores</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Product metadata (handle, vendor, type, price, status)</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Image and alt text status</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Top SEO issues per product</li>
            </ul>
          </div>
          <Button
            kind="primary"
            size="md"
            onClick={handleExport}
            disabled={downloading}
            data-testid="button-export-csv"
            renderIcon={() => downloading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          >
            {downloading ? "Generating..." : "Download CSV Report"}
          </Button>
        </div>
      </Tile>
    </div>
  );
}
