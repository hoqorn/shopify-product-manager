import { Tile } from "@carbon/react";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="empty-state">
      <Tile>
        <div className="flex-gap mb-3">
          <AlertCircle className="h-8 w-8" style={{ color: 'var(--cds-support-error)' }} />
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>404 Page Not Found</h1>
        </div>
        <p className="text-secondary text-sm mt-4">
          Did you forget to add the page to the router?
        </p>
      </Tile>
    </div>
  );
}
