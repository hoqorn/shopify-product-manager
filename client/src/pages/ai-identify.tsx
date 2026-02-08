import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Content,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Button,
  Tag,
  TextArea,
  TextInput,
  Tile,
  InlineLoading,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
} from "@carbon/react";
import { Camera, Search, Copy, Wand2, Loader2, ArrowRight, ExternalLink, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface IdentifyResult {
  productId: string;
  productTitle: string;
  imageUrl: string;
  productType: string;
  keyFeatures: string[];
  suggestedCategory: string;
  suggestedTitle: string;
  material: string;
  targetAudience: string;
  confidence: number;
  error?: string;
}

interface DuplicateGroup {
  products: Array<{ id: string; title: string; imageUrl: string | null; handle: string | null }>;
  similarity: number;
  reason: string;
}

interface TextIdentifyResult {
  identifiedProduct: string;
  productType: string;
  keyFeatures: string[];
  suggestedCategory: string;
  matchingProducts: Array<{ id: string; title: string; similarity: number; reason: string }>;
}

export default function AiIdentify() {
  const [selectedTab, setSelectedTab] = useState(0);

  return (
    <Content className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold mb-2">AI Product Identifier</h1>
        <p className="text-secondary">Use AI to identify products from images, find duplicates, and match products from text.</p>
      </div>

      <Tabs selectedIndex={selectedTab} onChange={({ selectedIndex }) => setSelectedTab(selectedIndex as number)}>
        <TabList aria-label="AI Identify tabs">
          <Tab>Image Recognition</Tab>
          <Tab>Duplicate Finder</Tab>
          <Tab>Text / URL Lookup</Tab>
          <Tab>Auto-Categorize</Tab>
        </TabList>
        <TabPanels>
          <TabPanel><ImageRecognitionTab /></TabPanel>
          <TabPanel><DuplicateFinderTab /></TabPanel>
          <TabPanel><TextLookupTab /></TabPanel>
          <TabPanel><AutoCategorizeTab /></TabPanel>
        </TabPanels>
      </Tabs>
    </Content>
  );
}

function ImageRecognitionTab() {
  const { toast } = useToast();
  const [results, setResults] = useState<IdentifyResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [identifyingId, setIdentifyingId] = useState<string | null>(null);

  const { data: productsData } = useQuery({
    queryKey: ["/api/products"],
    queryFn: async () => {
      const res = await fetch("/api/products");
      return res.json();
    },
  });

  const products = productsData || [];
  const productsWithImages = products.filter((p: any) => p.imageUrl);

  const identifySingle = async (productId: string) => {
    setIdentifyingId(productId);
    try {
      const res = await fetch("/api/ai/identify/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setResults(prev => {
        const filtered = prev.filter(r => r.productId !== productId);
        return [...filtered, data];
      });
      toast({ title: "Identified!", description: `${data.productType} (${Math.round(data.confidence * 100)}% confidence)` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setIdentifyingId(null);
    }
  };

  const identifyAll = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/identify/batch-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults(data.results || []);
      const msg = data.processed < data.total
        ? `Identified ${data.processed} of ${data.total} products (batch limit)`
        : `Identified ${data.total} products`;
      toast({ title: "Batch Complete", description: msg });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const getResult = (productId: string) => results.find(r => r.productId === productId);

  return (
    <div className="mt-4">
      <div className="flex-between mb-4">
        <p className="text-secondary">AI analyzes each product image to identify what it is, suggest categories, and improve titles.</p>
        <Button kind="primary" size="sm" onClick={identifyAll} disabled={loading || productsWithImages.length === 0}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Scanning...</> : <><Camera className="w-4 h-4 mr-2" /> Identify All ({productsWithImages.length})</>}
        </Button>
      </div>

      {productsWithImages.length === 0 ? (
        <Tile className="p-6 text-center">
          <p className="text-secondary">No products with images found. Sync your products first.</p>
        </Tile>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {productsWithImages.map((product: any) => {
            const result = getResult(product.id);
            const isIdentifying = identifyingId === product.id;

            return (
              <Tile key={product.id} style={{ padding: "1rem" }}>
                <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    style={{ width: "80px", height: "80px", objectFit: "cover", borderRadius: "4px", flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="flex-between mb-1">
                      <h4 className="font-medium" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {product.title}
                      </h4>
                      <Button
                        kind="tertiary"
                        size="sm"
                        onClick={() => identifySingle(product.id)}
                        disabled={isIdentifying || loading}
                      >
                        {isIdentifying ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Eye className="w-3 h-3 mr-1" />}
                        {isIdentifying ? "Identifying..." : "Identify"}
                      </Button>
                    </div>
                    <p className="text-xs text-secondary mb-1">
                      Current type: {product.productType || "None"} | Vendor: {product.vendor || "Unknown"}
                    </p>

                    {result && !result.error && (
                      <div style={{ marginTop: "0.5rem", padding: "0.75rem", background: "var(--cds-layer-02)", borderRadius: "4px", border: "1px solid var(--cds-border-subtle)" }}>
                        <div className="flex-gap mb-2">
                          <Tag type={result.confidence >= 0.8 ? "green" : result.confidence >= 0.5 ? "teal" : "gray"} size="sm">
                            {Math.round(result.confidence * 100)}% confident
                          </Tag>
                          <Tag type="blue" size="sm">{result.productType}</Tag>
                          <Tag type="purple" size="sm">{result.suggestedCategory}</Tag>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", fontSize: "0.8125rem" }}>
                          <div>
                            <span className="text-secondary">Suggested Title:</span>
                            <div className="font-medium">{result.suggestedTitle}</div>
                          </div>
                          <div>
                            <span className="text-secondary">Material:</span>
                            <div>{result.material}</div>
                          </div>
                          <div>
                            <span className="text-secondary">Target Audience:</span>
                            <div>{result.targetAudience}</div>
                          </div>
                          <div>
                            <span className="text-secondary">Key Features:</span>
                            <div>{result.keyFeatures.join(", ")}</div>
                          </div>
                        </div>
                      </div>
                    )}
                    {result?.error && (
                      <Tag type="red" size="sm" className="mt-1">{result.error}</Tag>
                    )}
                  </div>
                </div>
              </Tile>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DuplicateFinderTab() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [groups, setGroups] = useState<DuplicateGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [scanned, setScanned] = useState(false);

  const scanDuplicates = async () => {
    setLoading(true);
    setScanned(false);
    try {
      const res = await fetch("/api/ai/identify/duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGroups(data.groups || []);
      setScanned(true);
      toast({
        title: "Scan Complete",
        description: data.duplicateGroups > 0
          ? `Found ${data.duplicateGroups} potential duplicate group(s) among ${data.totalProducts} products`
          : `No duplicates found among ${data.totalProducts} products`,
      });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4">
      <div className="flex-between mb-4">
        <p className="text-secondary">AI compares all your products to find duplicates or very similar listings.</p>
        <Button kind="primary" size="sm" onClick={scanDuplicates} disabled={loading}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Scanning...</> : <><Copy className="w-4 h-4 mr-2" /> Scan for Duplicates</>}
        </Button>
      </div>

      {loading && (
        <Tile className="p-6 text-center">
          <InlineLoading description="Analyzing products for duplicates... This may take a moment." />
        </Tile>
      )}

      {scanned && groups.length === 0 && (
        <Tile className="p-6 text-center">
          <p className="font-medium mb-1">No Duplicates Found</p>
          <p className="text-secondary">All your products appear to be unique.</p>
        </Tile>
      )}

      {groups.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {groups.map((group, idx) => (
            <Tile key={idx} style={{ padding: "1rem" }}>
              <div className="flex-between mb-2">
                <h4 className="font-medium">Duplicate Group #{idx + 1}</h4>
                <div className="flex-gap">
                  <Tag type={group.similarity >= 80 ? "red" : group.similarity >= 60 ? "magenta" : "gray"} size="sm">
                    {group.similarity}% similar
                  </Tag>
                </div>
              </div>
              <p className="text-xs text-secondary mb-3">{group.reason}</p>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {group.products.map((product) => (
                  <div
                    key={product.id}
                    style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.5rem", background: "var(--cds-layer-02)", borderRadius: "4px", cursor: "pointer" }}
                    onClick={() => navigate(`/products/${product.id}`)}
                  >
                    {product.imageUrl && (
                      <img src={product.imageUrl} alt="" style={{ width: "40px", height: "40px", objectFit: "cover", borderRadius: "4px" }} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.875rem" }}>{product.title}</div>
                      <div className="text-xs text-secondary">{product.handle || "no handle"}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-secondary" />
                  </div>
                ))}
              </div>
            </Tile>
          ))}
        </div>
      )}
    </div>
  );
}

function TextLookupTab() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [inputText, setInputText] = useState("");
  const [inputUrl, setInputUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TextIdentifyResult | null>(null);

  const identify = async () => {
    if (!inputText && !inputUrl) {
      toast({ title: "Input Required", description: "Enter a product description or URL", variant: "destructive" });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/ai/identify/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: inputText, url: inputUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      toast({ title: "Identified!", description: data.identifiedProduct });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4">
      <p className="text-secondary mb-4">Paste a product description or URL, and AI will identify what it is and find matching products in your store.</p>

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem", maxWidth: "600px" }}>
        <TextArea
          id="text-input"
          labelText="Product Description"
          placeholder="Paste a product description, specifications, or any text about a product..."
          value={inputText}
          onChange={(e: any) => setInputText(e.target.value)}
          rows={5}
        />

        <TextInput
          id="url-input"
          labelText="Product URL (optional)"
          placeholder="https://example.com/product-page"
          value={inputUrl}
          onChange={(e: any) => setInputUrl(e.target.value)}
        />

        <Button kind="primary" size="sm" onClick={identify} disabled={loading || (!inputText && !inputUrl)}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Identifying...</> : <><Search className="w-4 h-4 mr-2" /> Identify Product</>}
        </Button>
      </div>

      {result && (
        <div className="mt-6">
          <Tile style={{ padding: "1.5rem" }}>
            <h3 className="font-semibold text-lg mb-3">Identification Result</h3>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <p className="text-xs text-secondary">Identified As</p>
                <p className="font-medium text-lg">{result.identifiedProduct}</p>
              </div>
              <div>
                <p className="text-xs text-secondary">Product Type</p>
                <Tag type="blue" size="sm">{result.productType}</Tag>
              </div>
              <div>
                <p className="text-xs text-secondary">Category</p>
                <Tag type="purple" size="sm">{result.suggestedCategory}</Tag>
              </div>
              <div>
                <p className="text-xs text-secondary">Key Features</p>
                <div className="flex-gap" style={{ flexWrap: "wrap" }}>
                  {result.keyFeatures.map((f, i) => (
                    <Tag key={i} type="gray" size="sm">{f}</Tag>
                  ))}
                </div>
              </div>
            </div>

            {result.matchingProducts.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Matching Products in Your Store</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {result.matchingProducts.map((match) => (
                    <div
                      key={match.id}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.5rem 0.75rem", background: "var(--cds-layer-02)", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => navigate(`/products/${match.id}`)}
                    >
                      <div>
                        <div className="font-medium" style={{ fontSize: "0.875rem" }}>{match.title}</div>
                        <div className="text-xs text-secondary">{match.reason}</div>
                      </div>
                      <div className="flex-gap">
                        <Tag type={match.similarity >= 80 ? "green" : match.similarity >= 50 ? "teal" : "gray"} size="sm">
                          {match.similarity}% match
                        </Tag>
                        <ArrowRight className="w-4 h-4 text-secondary" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.matchingProducts.length === 0 && (
              <p className="text-secondary">No matching products found in your store.</p>
            )}
          </Tile>
        </div>
      )}
    </div>
  );
}

function AutoCategorizeTab() {
  const [, navigate] = useLocation();

  return (
    <div className="mt-4">
      <Tile style={{ padding: "2rem", textAlign: "center" }}>
        <Wand2 style={{ width: "48px", height: "48px", margin: "0 auto 1rem", color: "var(--cds-text-secondary)" }} />
        <h3 className="font-semibold text-lg mb-2">AI Auto-Categorization</h3>
        <p className="text-secondary mb-4" style={{ maxWidth: "500px", margin: "0 auto 1.5rem" }}>
          Automatically sort your products into smart categories using AI. The categorizer analyzes product titles, types, and descriptions to create a hierarchical category structure.
        </p>
        <Button kind="primary" onClick={() => navigate("/categories")}>
          Go to AI Categorization <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </Tile>
    </div>
  );
}
