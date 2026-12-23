/**
 * NumberFieldEditor.test.ts
 *
 * Drives the editable coordinate field's state the way the DOM input does, with
 * a latitude-like model that clamps to ±90.
 */

import { NumberProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { NumberFieldEditor } from "../src/common/NumberFieldEditor.js";

const createField = () => {
  const model = new NumberProperty(40.8);
  const editor = new NumberFieldEditor(
    (value) => toFixed(value, 1),
    (value) => {
      model.value = Math.max(-90, Math.min(90, value));
    },
  );
  model.link((value) => editor.setModelValue(value));
  return { model, editor };
};

describe("NumberFieldEditor", () => {
  it("follows the model when focus passes through without typing", () => {
    const { model, editor } = createField();
    editor.commit(); // blur
    model.value = -10;
    expect(editor.textProperty.value).toBe("-10.0");
  });

  it("applies a typed value on commit", () => {
    const { model, editor } = createField();
    editor.edit("5");
    expect(editor.textProperty.value).toBe("5");
    editor.commit();
    expect(model.value).toBe(5);
    expect(editor.textProperty.value).toBe("5.0");
  });

  it("shows the clamped value even when the model did not change", () => {
    const { model, editor } = createField();
    model.value = 90;
    editor.edit("99");
    editor.commit();
    expect(model.value).toBe(90);
    expect(editor.textProperty.value).toBe("90.0");
  });

  it("restores the current model value on cancel", () => {
    const { model, editor } = createField();
    editor.edit("40.");
    model.value = 12; // for example Reset All, or a location response
    expect(editor.textProperty.value).toBe("40.");
    editor.cancel();
    expect(editor.textProperty.value).toBe("12.0");
    model.value = 20;
    expect(editor.textProperty.value).toBe("20.0");
  });

  it.each(["", "-", ".", "-."])("rejects the incomplete entry %j", (text) => {
    const { model, editor } = createField();
    editor.edit(text);
    editor.commit();
    expect(model.value).toBe(40.8);
    expect(editor.textProperty.value).toBe("40.8");
  });

  it.each([
    ["-12.5", "-12.5"],
    ["12,5", "12.5"],
    ["−7", "-7"],
    ["1a2", "12"],
    ["1.2.3", "1.23"],
    ["3-4", "34"],
  ])("keeps only a signed decimal number: %j", (typed, shown) => {
    const { editor } = createField();
    editor.edit(typed);
    expect(editor.textProperty.value).toBe(shown);
  });
});
