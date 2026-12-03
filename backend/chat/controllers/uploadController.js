import cloudinary from "../../utils/cloudinary.js";
import stream from "stream";

export const uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file provided" });
    }

    // Use 'raw' for non-image files (like PDFs) so Cloudinary doesn't try to transform them
    const resourceType = req.file.mimetype.startsWith("image/") ? "image" : "raw";

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "chat_app",
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) {
          console.error("Cloudinary Upload Error:", error);
          return res
            .status(500)
            .json({ success: false, message: "Cloudinary upload failed" });
        }

        return res.status(200).json({
          success: true,
          url: result.secure_url,
          format: result.format,
          resource_type: resourceType,
        });
      },
    );

    const bufferStream = new stream.PassThrough();
    bufferStream.end(req.file.buffer);
    bufferStream.pipe(uploadStream);
  } catch (error) {
    console.error("Error in uploadFile:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
