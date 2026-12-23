/**
 * EditableNumberFieldNode.ts
 *
 * A compact label + white numeric field + unit row, matching the original NAAP
 * coordinate inputs beneath each sky view. Click or tab to the field and type a
 * number, which replaces the old one. Enter or leaving the field applies it and
 * Escape restores the current value.
 *
 * The field's parallel-DOM element is a real text input, so screen readers
 * announce it as one and touch devices can show their keyboard. The visible
 * rectangle and text only mirror it. The editing rules live in NumberFieldEditor.
 */

import { PatternStringProperty, type ReadOnlyProperty } from "scenerystack/axon";
import { HBox, Node, Rectangle, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import BasicCoordinatesAndSeasonsColors from "../../BasicCoordinatesAndSeasonsColors.js";
import { CONTROL_FONT_SIZE } from "../../BasicCoordinatesAndSeasonsConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import { NumberFieldEditor } from "../NumberFieldEditor.js";

const FIELD_WIDTH = 52;
const FIELD_HEIGHT = 18;
const MAX_CHARACTERS = 8;

export type EditableNumberFieldNodeOptions = {
  labelProperty: ReadOnlyProperty<string>;
  unit: string;
  /** Text shown for a model value. */
  formatValue: (value: number) => string;
  /** Applies an entered number to the model, clamping or wrapping it as needed. */
  onCommit: (value: number) => void;
};

export class EditableNumberFieldNode extends HBox {
  private readonly editor: NumberFieldEditor;

  public constructor(options: EditableNumberFieldNodeOptions) {
    const { labelProperty, unit, formatValue, onCommit } = options;
    const editor = new NumberFieldEditor(formatValue, onCommit);

    const controls = StringManager.getInstance().getControlStrings();
    const labelStringProperty = new PatternStringProperty(controls.fieldLabelPatternStringProperty, {
      label: labelProperty,
    });
    const label = new Text(labelStringProperty, {
      font: new PhetFont(CONTROL_FONT_SIZE),
      fill: BasicCoordinatesAndSeasonsColors.textColorProperty,
    });

    const fieldBackground = new Rectangle(0, 0, FIELD_WIDTH, FIELD_HEIGHT, {
      fill: BasicCoordinatesAndSeasonsColors.controlSurfaceColorProperty,
      stroke: BasicCoordinatesAndSeasonsColors.gridColorProperty,
      lineWidth: 1,
      cornerRadius: 2,
    });
    const valueText = new Text(editor.textProperty, {
      font: new PhetFont(CONTROL_FONT_SIZE),
      fill: BasicCoordinatesAndSeasonsColors.controlSurfaceTextColorProperty,
      maxWidth: FIELD_WIDTH - 6,
    });
    valueText.localBoundsProperty.link(() => {
      valueText.center = fieldBackground.center;
    });

    const fieldNode = new Node({
      children: [fieldBackground, valueText],
      tagName: "input",
      inputType: "text",
      pdomAttributes: [
        { attribute: "inputmode", value: "decimal" },
        { attribute: "autocomplete", value: "off" },
        { attribute: "maxlength", value: String(MAX_CHARACTERS) },
      ],
      focusable: true,
      accessibleName: labelProperty,
      cursor: "text",
    });

    const unitText = new Text(unit, {
      font: new PhetFont(CONTROL_FONT_SIZE),
      fill: BasicCoordinatesAndSeasonsColors.textColorProperty,
    });

    super({
      spacing: 4,
      align: "center",
      children: [label, fieldNode, unitText],
    });
    this.editor = editor;

    // The DOM input while it has focus. Its text is kept selected between edits, so that
    // the first typed character replaces the old value.
    let focusedInput: HTMLInputElement | null = null;

    const textListener = (text: string): void => {
      fieldNode.inputValue = text;
      if (focusedInput && !editor.isEditing) {
        // Scenery skips values it believes are already shown, so write the element too.
        focusedInput.value = text;
        focusedInput.select();
      }
    };
    editor.textProperty.link(textListener);

    fieldNode.addInputListener({
      // Pointer hits land on the painted field, not on the DOM input.
      down: () => fieldNode.focus(),
      focus: (event) => {
        const target = event.domEvent?.target;
        if (target instanceof HTMLInputElement) {
          focusedInput = target;
          target.select();
        }
      },
      blur: () => {
        focusedInput = null;
        editor.commit();
      },
      input: (event) => {
        const target = event.domEvent?.target;
        if (target instanceof HTMLInputElement) {
          editor.edit(target.value);
          if (target.value !== editor.textProperty.value) {
            target.value = editor.textProperty.value;
          }
        }
      },
      keydown: (event) => {
        // Arrow keys move the text cursor here, so keep them from panning a zoomed sim.
        event.pointer.reserveForKeyboardDrag();
        const key = event.domEvent?.key;
        if (key === "Enter") {
          editor.commit();
          focusedInput?.select();
        } else if (key === "Escape") {
          editor.cancel();
          focusedInput?.select();
        }
      },
    });

    this.disposeEmitter.addListener(() => {
      editor.textProperty.unlink(textListener);
      fieldNode.dispose();
      valueText.dispose();
      label.dispose();
      labelStringProperty.dispose();
    });
  }

  /** Shows a new model value. An edit in progress keeps its text until it ends. */
  public setDisplayValue(value: number): void {
    this.editor.setModelValue(value);
  }

  /** Discards an edit in progress, for Reset All. */
  public cancelEditing(): void {
    this.editor.cancel();
  }
}
