import {
    uploadToCloudinary,
    uploadMultipleToCloudinary,
    deleteFromCloudinary,
  } from '../services/CloudinaryService.js';
  
  export const uploadFile = async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file uploaded',
        });
      }
  
      const result = await uploadToCloudinary(req.file);
  
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  };
  
  export const uploadMultipleFiles = async (req, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No files uploaded',
        });
      }
  
      const results = await uploadMultipleToCloudinary(req.files);
  
      const successResults = results
        .filter(r => r.status === 'fulfilled')
        .map(r => r.value);
  
      const failedResults = results
        .filter(r => r.status === 'rejected')
        .map(r => r.reason.message);
  
      res.json({
        success: failedResults.length === 0,
        data: successResults,
        errors: failedResults.length > 0 ? failedResults : undefined,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  };
  
  export const deleteFile = async (req, res) => {
    try {
      const { publicId } = req.params;
      const success = await deleteFromCloudinary(decodeURIComponent(publicId));
  
      res.json({
        success,
        data: { result: success ? 'ok' : 'failed' },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  };