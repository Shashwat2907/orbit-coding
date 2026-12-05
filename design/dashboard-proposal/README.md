# Orbit Dashboard proposal

[Desktop preview](desktop.jpg) · [Phone preview](phone.jpg) · [Design and motion notes](brief.md)

This light-mode design brings together [Craft](https://www.craft.do/)'s serif
typography and tactile materials, [Routine](https://www.routine.co/)'s task and
agenda structure, and [Sublime](https://sublime.app/)'s use of one strong visual
element. The warm yellow task surface and Gloock serif are proposed design
choices. The profile sits at the bottom of the desktop sidebar and in the phone
header.

Run the prototype with Node from the repository root.

```sh
node design/dashboard-proposal/server.mjs
```

Open http://127.0.0.1:5216/ and choose **Replay entrance**. The [motion
storyboard](http://127.0.0.1:5216/motion) explains the sequence and includes a
replayable example.

The current task leads, then the day's plan, revision, and recent activity. The
prototype uses fixed sample records. Resume and Pause run a local demonstration
timer. The filters, day selector, disclosures, and task and Orby dialogs can be
tried. Other navigation opens a preview notice. The prototype has no account,
capture, or AI connection.

Browser checks covered widths of 1440, 834, 390, and 320 CSS pixels. The page fit
each width. Resume and Pause updated the task and its agenda row. The development
filter showed one 35 minute block. A different day showed the sample empty
state. The Orby dialog showed the current task. The storyboard opened and its
replay control targeted the embedded prototype. Motion feel on a physical phone
and the reduced-motion setting were not tested.

The screenshots show the prototype with its review toolbar hidden. Gloock is
included with its open font license. Manrope comes from the existing Orbit font
assets. The prototype is ready for design review before integration.
