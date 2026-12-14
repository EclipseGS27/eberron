# Eberron: Fractured Age

Browser RTS asset repository. Current focus: Cannith–Karrnath and Talenta.

- `assets/models/`: 20 standalone runtime GLB models from batches A02–A04.
- `assets/source/`: generation scripts, integration manifests and batch notes.
- `assets/previews/`: rendered contact sheets.

GLB assets use Y-up and vertex colors; load the animation clips by name from each batch manifest. Models are prototypes, not final artwork. No browser gameplay implementation is included yet.

## B01 animation pass

The 20 GLBs now contain 105 named clips. [Build and inspect them](assets/source/anim/README.md) or browse the [contact strips](assets/previews/anim/). The [runtime sidecar](assets/animation/clips.json) records clip lengths, presentation events and stride distances. The simulation remains authoritative.
