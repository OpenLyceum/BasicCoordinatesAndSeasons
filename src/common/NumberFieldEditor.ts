/**
 * NumberFieldEditor.ts
 *
 * The text state behind an editable number field. Outside an edit the text always
 * shows the model value. An edit starts with the first change the user types and
 * ends with commit or cancel, after which the text is redrawn from the model, so
 * a clamped, wrapped or rejected entry never stays on display.
 */

import { StringProperty, type TReadOnlyProperty } from "scenerystack/axon";

/** Keeps the characters of a signed decimal number: one leading minus, digits, one decimal point. */
const sanitize = (raw: string): string => {
  const normalized = raw.replace(/,/g, ".").replace(/−/g, "-");
  const sign = normalized.trimStart().startsWith("-") ? "-" : "";
  const [integer = "", ...decimals] = normalized.replace(/[^\d.]/g, "").split(".");
  return `${sign}${integer}${decimals.length > 0 ? `.${decimals.join("")}` : ""}`;
};

const parse = (text: string): number | null => {
  const value = Number(text);
  return /\d/.test(text) && Number.isFinite(value) ? value : null;
};

export class NumberFieldEditor {
  private readonly _textProperty = new StringProperty("");
  private _isEditing = false;
  private modelText = "";
  private readonly formatValue: (value: number) => string;
  private readonly onCommit: (value: number) => void;

  /**
   * @param formatValue - text shown for a model value
   * @param onCommit - applies an entered number to the model, clamping or wrapping it as needed
   */
  public constructor(formatValue: (value: number) => string, onCommit: (value: number) => void) {
    this.formatValue = formatValue;
    this.onCommit = onCommit;
  }

  /** The text the field shows. */
  public get textProperty(): TReadOnlyProperty<string> {
    return this._textProperty;
  }

  public get isEditing(): boolean {
    return this._isEditing;
  }

  /** Tracks the model. An edit in progress keeps its own text until it ends. */
  public setModelValue(value: number): void {
    this.modelText = this.formatValue(value);
    if (!this._isEditing) {
      this._textProperty.value = this.modelText;
    }
  }

  /** Takes the whole text of the field after the user changed it. */
  public edit(rawText: string): void {
    this._isEditing = true;
    this._textProperty.value = sanitize(rawText);
  }

  /** Applies the entered number, if there is one, and shows the resulting model value. */
  public commit(): void {
    if (!this._isEditing) {
      return;
    }
    const value = parse(this._textProperty.value);
    this._isEditing = false;
    if (value !== null) {
      this.onCommit(value);
    }
    this._textProperty.value = this.modelText;
  }

  /** Discards the edit and shows the model value again. */
  public cancel(): void {
    this._isEditing = false;
    this._textProperty.value = this.modelText;
  }
}
