import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  title: string;
  /** Second headline line, rendered in the brand gradient. */
  accent?: string;
  description?: string;
  align?: "left" | "center";
  eyebrow?: string;
};

export function SectionHeading({
  title,
  accent,
  description,
  align = "center",
  eyebrow,
}: SectionHeadingProps) {
  return (
    <div className={cn(align === "center" ? "mx-auto text-center" : "text-left")}>
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h2 className="display mt-4 text-4xl text-foreground md:text-6xl">
        {title}
        {accent ? (
          <>
            <br />
            <span className="text-gradient">{accent}</span>
          </>
        ) : null}
      </h2>
      {description ? (
        <p
          className={cn(
            "mt-5 max-w-xl text-lg text-muted-foreground",
            align === "center" && "mx-auto"
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
