// Loaded invisibly for every client while the room is open, so the Range Bands
// mode exists whether or not the panel is open.
import OBR from "@owlbear-rodeo/sdk";
import { registerRangeTool } from "./obr";

OBR.onReady(() => {
  registerRangeTool().catch((error) => {
    console.error("[hyp3e-ranges] registering tool", error);
    void OBR.notification.show("Range Bands: could not register the range mode.", "ERROR");
  });
});
