import { BadRequestException } from '@nestjs/common';
import { ExercisesService } from '../../src/exercises/exercises.service';

describe('Upload exercise video', () => {
  it('passes video data, folder and MIME type to the upload service', async () => {
    const cloudinary = { uploadVideo: jest.fn().mockResolvedValue('https://example.com/video.mp4') };
    const service = new ExercisesService({} as any, cloudinary as any);
    const data = Buffer.from('video');
    await expect(service.uploadExerciseVideo(data, 'training', 'video/mp4')).resolves.toEqual({ videoUrl: 'https://example.com/video.mp4' });
    expect(cloudinary.uploadVideo).toHaveBeenCalledWith(data, 'training', 'video/mp4');
  });
  it('rejects empty video without uploading', async () => {
    const cloudinary = { uploadVideo: jest.fn() };
    const service = new ExercisesService({} as any, cloudinary as any);
    await expect(service.uploadExerciseVideo('')).rejects.toThrow(BadRequestException);
    expect(cloudinary.uploadVideo).not.toHaveBeenCalled();
  });
});
