import { useState } from "react";
import {
  GOOGLE_DESCRIPTION_LIMIT,
  GOOGLE_HEADLINE_LIMIT,
  validateAsset,
} from "./checks";
import type { Asset, AssetContent, CampaignPlan, FormField } from "./types";

interface DraftsProps {
  plan: CampaignPlan;
  generating: boolean;
  busyAssetId: string | null;
  onGenerate: () => void;
  onSave: (assetId: string, content: AssetContent) => void;
  onRegenerate: (assetId: string) => void;
  onApprove: (assetId: string) => void;
}

function assetTitle(asset: Asset): string {
  if (asset.kind === "landing") return "Landing page";
  if (asset.kind === "form") return "Registration form";
  return `${asset.channel ?? "Ad"} ad`;
}

const FIELD_LABELS: Record<string, string> = {
  full_name: "Full name",
  email: "Email",
  email_consent: "Email me about this event",
};

function fieldLabel(field: FormField): string {
  return FIELD_LABELS[field.name] ?? field.name.replaceAll("_", " ");
}

function FormPreview({ fields }: { fields: FormField[] }) {
  return (
    <div className="form-preview">
      <p className="hint">Preview of the registration form applicants would see.</p>
      {fields.map((field) =>
        field.type === "checkbox" ? (
          <label key={field.name} className="preview-check">
            <input type="checkbox" disabled />
            <span>
              {fieldLabel(field)}
              {field.required ? " *" : ""}
            </span>
          </label>
        ) : (
          <label key={field.name}>
            {fieldLabel(field)}
            {field.required ? " *" : ""}
            <input
              type={field.type === "email" ? "email" : "text"}
              disabled
              placeholder={fieldLabel(field)}
            />
          </label>
        ),
      )}
    </div>
  );
}

export function Drafts({
  plan,
  generating,
  busyAssetId,
  onGenerate,
  onSave,
  onRegenerate,
  onApprove,
}: DraftsProps) {
  const [edits, setEdits] = useState<Record<string, AssetContent>>({});
  const locked = plan.status === "launched";
  const needsGenerate =
    plan.status === "plan_approved" && plan.assets.length === 0;

  function currentContent(asset: Asset): AssetContent {
    return edits[asset.id] ?? asset.content;
  }

  function patch(asset: Asset, field: keyof AssetContent, value: string) {
    const base = currentContent(asset);
    setEdits((current) => ({
      ...current,
      [asset.id]: { ...base, [field]: value },
    }));
  }

  return (
    <section className="panel">
      <h2>Drafts</h2>
      {needsGenerate ? (
        <div className="approve-row">
          <button type="button" disabled={generating} onClick={onGenerate}>
            {generating ? "Generating…" : "Generate drafts"}
          </button>
          <span className="hint inline-hint">
            Creates one ad per selected channel, plus a landing page and form.
          </span>
        </div>
      ) : null}

      {plan.assets.length === 0 && !needsGenerate ? (
        <p className="empty">Approve a plan to generate campaign drafts.</p>
      ) : null}

      <div className="asset-list">
        {plan.assets.map((asset) => {
          const content = currentContent(asset);
          const isGoogle = asset.channel === "Google Search";
          const busy = busyAssetId === asset.id;
          const checkErrors = validateAsset({ ...asset, content });
          return (
            <article key={asset.id} className="asset-card">
              <div className="asset-head">
                <h3>{assetTitle(asset)}</h3>
                <span className={asset.approved ? "status approved" : "status"}>
                  {asset.approved ? "approved" : "draft"}
                </span>
              </div>

              <label>
                {asset.kind === "ad" && asset.channel === "Email"
                  ? "Subject"
                  : "Headline"}
                <input
                  value={content.headline}
                  disabled={locked}
                  onChange={(e) => patch(asset, "headline", e.target.value)}
                />
                {isGoogle ? (
                  <span
                    className={
                      content.headline.length > GOOGLE_HEADLINE_LIMIT
                        ? "char-count over"
                        : "char-count"
                    }
                  >
                    {content.headline.length}/{GOOGLE_HEADLINE_LIMIT}
                  </span>
                ) : null}
              </label>

              <label>
                {asset.kind === "ad" && asset.channel === "Email"
                  ? "Preheader"
                  : "Description"}
                <textarea
                  rows={2}
                  value={content.description}
                  disabled={locked}
                  onChange={(e) => patch(asset, "description", e.target.value)}
                />
                {isGoogle ? (
                  <span
                    className={
                      content.description.length > GOOGLE_DESCRIPTION_LIMIT
                        ? "char-count over"
                        : "char-count"
                    }
                  >
                    {content.description.length}/{GOOGLE_DESCRIPTION_LIMIT}
                  </span>
                ) : null}
              </label>

              {asset.kind !== "form" ? (
                <label>
                  Body
                  <textarea
                    rows={4}
                    value={content.body}
                    disabled={locked}
                    onChange={(e) => patch(asset, "body", e.target.value)}
                  />
                </label>
              ) : (
                <>
                  <p className="hint">{content.body}</p>
                  <FormPreview fields={content.fields} />
                </>
              )}

              {checkErrors.length > 0 ? (
                <ul className="check-errors">
                  {checkErrors.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}

              <div className="asset-actions">
                <button
                  type="button"
                  disabled={locked || busy}
                  onClick={() => {
                    onSave(asset.id, content);
                    setEdits((current) => {
                      const next = { ...current };
                      delete next[asset.id];
                      return next;
                    });
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={locked || busy}
                  onClick={() => {
                    setEdits((current) => {
                      const next = { ...current };
                      delete next[asset.id];
                      return next;
                    });
                    onRegenerate(asset.id);
                  }}
                >
                  Regenerate
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={
                    locked || busy || asset.approved || checkErrors.length > 0
                  }
                  onClick={() => onApprove(asset.id)}
                >
                  {asset.approved ? "Approved" : "Approve asset"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
