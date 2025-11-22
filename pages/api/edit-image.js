import { fal } from "@fal-ai/client";
import * as fs from "fs";
import * as path from "path";

fal.config({
  credentials: process.env.FAL_KEY
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { facilityImage, crowdImage } = req.body;

    const crowdDir = path.join(process.cwd(), "images", "crowd");
    const facilityDir = path.join(process.cwd(), "images", "facility");

    let crowdFileName = crowdImage;
    let facilityFileName = facilityImage;

    if (!crowdFileName) {
      const crowdFiles = fs.readdirSync(crowdDir).filter(file =>
        /\.(jpg|jpeg|png|avif|webp)$/i.test(file) && file !== '.gitkeep'
      );
      if (crowdFiles.length === 0) {
        return res.status(400).json({ error: "No image files found in crowd folder" });
      }
      crowdFileName = crowdFiles[0];
    }

    if (!facilityFileName) {
      const facilityFiles = fs.readdirSync(facilityDir).filter(file =>
        /\.(jpg|jpeg|png|avif|webp)$/i.test(file) && file !== '.gitkeep'
      );
      if (facilityFiles.length === 0) {
        return res.status(400).json({ error: "No image files found in facility folder" });
      }
      facilityFileName = facilityFiles[0];
    }

    const crowdImagePath = path.join(crowdDir, crowdFileName);
    const crowdBuffer = fs.readFileSync(crowdImagePath);
    const crowdBlob = new Blob([crowdBuffer]);

    const crowdUrl = await fal.storage.upload(crowdBlob);

    const facilityImagePath = path.join(facilityDir, facilityFileName);
    const facilityBuffer = fs.readFileSync(facilityImagePath);
    const facilityBlob = new Blob([facilityBuffer]);

    const facilityUrl = await fal.storage.upload(facilityBlob);

    const [resultA, resultB] = await Promise.all([
      fal.subscribe("fal-ai/alpha-image-232/edit-image", {
        input: {
          prompt: "Show the crowd of people calmly exiting the facility through the main exit",
          image_urls: [crowdUrl, facilityUrl]
        },
        logs: true
      }),
      fal.subscribe("fal-ai/alpha-image-232/edit-image", {
        input: {
          prompt: "Show the crowd of people quickly evacuating the facility through emergency exits",
          image_urls: [crowdUrl, facilityUrl]
        },
        logs: true
      })
    ]);

    return res.status(200).json({
      success: true,
      scenarioA: resultA.data.images?.[0],
      scenarioB: resultB.data.images?.[0],
      crowdImage: crowdFileName,
      facilityImage: facilityFileName
    });

  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({ error: error.message });
  }
}
