import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:geolocator/geolocator.dart';

import '../data/mission_repository.dart';
import '../domain/entities/mission.dart';
import '../domain/usecases/complete_mission_use_case.dart';

class MissionVerifyPage extends StatefulWidget {
  const MissionVerifyPage({super.key, required this.mission});

  final Mission mission;

  @override
  State<MissionVerifyPage> createState() => _MissionVerifyPageState();
}

class _MissionVerifyPageState extends State<MissionVerifyPage> {
  final _noteController = TextEditingController();
  final _imagePicker = ImagePicker();
  XFile? _evidenceImage;
  bool _isSubmitting = false;
  bool _isCapturingGps = false;
  bool _gpsFailed = false;
  bool _needsLocationSettings = false;
  bool _needsAppSettings = false;
  Position? _position;
  late String _gpsMessage = widget.mission.isGps
      ? 'Chưa ghi nhận vị trí GPS (bắt buộc)'
      : 'Vị trí GPS (không bắt buộc)';

  Future<Position?> _getPositionWithFallback() async {
    try {
      return await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 10),
      );
    } on TimeoutException {
      try {
        return await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.medium,
          timeLimit: const Duration(seconds: 8),
        );
      } on TimeoutException {
        return await Geolocator.getLastKnownPosition();
      }
    }
  }

  Future<void> _captureLocation() async {
    if (_isCapturingGps) return;
    setState(() {
      _isCapturingGps = true;
      _gpsFailed = false;
      _needsLocationSettings = false;
      _needsAppSettings = false;
      _gpsMessage = 'Đang lấy vị trí GPS...';
    });

    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        if (mounted) {
          setState(() {
            _position = null;
            _gpsFailed = true;
            _needsLocationSettings = true;
            _gpsMessage =
                'GPS đang tắt. Hãy bật Vị trí (Location) trên thiết bị rồi thử lại.';
          });
        }
        return;
      }
      if (!mounted) return;
      var permission = await Geolocator.checkPermission();
      if (!mounted) return;
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (!mounted) return;
      if (permission == LocationPermission.denied) {
        setState(() {
          _position = null;
          _gpsFailed = true;
          _gpsMessage = 'Chưa cấp quyền vị trí cho ứng dụng.';
        });
        return;
      }
      if (permission == LocationPermission.deniedForever) {
        setState(() {
          _position = null;
          _gpsFailed = true;
          _needsAppSettings = true;
          _gpsMessage =
              'Quyền vị trí đã bị từ chối vĩnh viễn. Hãy cấp quyền trong Cài đặt ứng dụng.';
        });
        return;
      }

      final position = await _getPositionWithFallback();
      if (!mounted) return;
      if (position == null) {
        setState(() {
          _position = null;
          _gpsFailed = true;
          _gpsMessage =
              'Hết thời gian chờ tín hiệu GPS. Hãy kiểm tra vị trí trên thiết bị và thử lại.';
        });
        return;
      }
      setState(() {
        _position = position;
        _gpsFailed = false;
        _gpsMessage =
            'Đã ghi nhận GPS (sai số ${position.accuracy.round()} m)';
      });
    } on TimeoutException {
      if (mounted) {
        setState(() {
          _position = null;
          _gpsFailed = true;
          _gpsMessage =
              'Hết thời gian chờ tín hiệu GPS. Hãy kiểm tra vị trí trên thiết bị và thử lại.';
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() {
          _position = null;
          _gpsFailed = true;
          _gpsMessage =
              'Không lấy được GPS: ${error.toString().replaceFirst('Exception: ', '')}';
        });
      }
    } finally {
      if (mounted) setState(() => _isCapturingGps = false);
    }
  }

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_isSubmitting) return;
    if (_evidenceImage == null) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Vui lòng chụp ảnh minh chứng trước.')));
      return;
    }
    if (widget.mission.isGps && widget.mission.orderVendorId == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Nhiệm vụ GPS cần vé đã thanh toán của tour này.')));
      return;
    }
    setState(() => _isSubmitting = true);
    try {
      if (widget.mission.isGps && _position == null) {
        await _captureLocation();
        if (!mounted) return;
        if (_position == null) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(_gpsMessage)));
          return;
        }
      }
      final result =
          await CompleteMissionUseCase(const MissionRepositoryImpl())(
        widget.mission.id,
        proofPath: _evidenceImage!.path,
        note: _noteController.text.trim(),
        latitude: _position?.latitude,
        longitude: _position?.longitude,
        gpsAccuracy: _position?.accuracy,
        orderVendorId: widget.mission.orderVendorId,
        capturedAt: _position?.timestamp,
        isMockLocation: _position?.isMocked ?? false,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text(result.submissionMessage.isNotEmpty
                ? result.submissionMessage
                : 'Đã gửi xác thực nhiệm vụ.')));
        Navigator.pop(context, true);
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text(error.toString().replaceFirst('Exception: ', ''))));
      }
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _takeEvidencePhoto() async {
    try {
      final image = await _imagePicker.pickImage(
        source: ImageSource.camera,
        imageQuality: 85,
        maxWidth: 1600,
      );
      if (mounted && image != null) {
        setState(() => _evidenceImage = image);
        if (widget.mission.isGps) {
          await _captureLocation();
        }
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể mở camera: $error')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: const Color(0xFFF8FAF8),
        appBar: AppBar(
          title: const Text('Xác thực Nhiệm vụ'),
          backgroundColor: const Color(0xFFF8FAF8),
        ),
        body: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text(widget.mission.title,
                style: const TextStyle(
                    color: Color(0xFF26332D),
                    fontSize: 20,
                    fontWeight: FontWeight.w800)),
            const SizedBox(height: 22),
            const Text('Ảnh minh chứng',
                style: TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: _takeEvidencePhoto,
              child: Container(
                height: 150,
                decoration: BoxDecoration(
                    color: const Color(0xFFF0F1EC),
                    borderRadius: BorderRadius.circular(16)),
                clipBehavior: Clip.antiAlias,
                child: _evidenceImage == null
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.camera_alt_outlined,
                                color: Color(0xFF89968F), size: 28),
                            const SizedBox(height: 8),
                            Text(
                              widget.mission.isGps
                                  ? 'Chụp ảnh để xác thực tại Checkpoint GPS'
                                  : 'Chụp ảnh minh chứng để hoàn thành nhiệm vụ',
                              style: const TextStyle(color: Color(0xFF89968F)),
                            ),
                          ],
                        ),
                      )
                    : Stack(
                        fit: StackFit.expand,
                        children: [
                          Image.file(
                            File(_evidenceImage!.path),
                            fit: BoxFit.cover,
                          ),
                          Positioned(
                            right: 10,
                            bottom: 10,
                            child: FilledButton.icon(
                              onPressed: _takeEvidencePhoto,
                              icon: const Icon(Icons.refresh, size: 16),
                              label: const Text('Chụp lại'),
                              style: FilledButton.styleFrom(
                                  backgroundColor: Colors.black54),
                            ),
                          ),
                        ],
                      ),
              ),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                  color: _gpsFailed
                      ? const Color(0xFFFDF0ED)
                      : const Color(0xFFE6EFEB),
                  borderRadius: BorderRadius.circular(10)),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        if (_isCapturingGps) ...[
                          const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Color(0xFF4E7567),
                            ),
                          ),
                          const SizedBox(width: 8),
                        ],
                        Expanded(
                          child: Text(
                            _gpsMessage,
                            style: TextStyle(
                              color: _gpsFailed
                                  ? const Color(0xFFB33A2B)
                                  : const Color(0xFF4E7567),
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ],
                    ),
                    Wrap(
                      spacing: 8,
                      children: [
                        TextButton(
                          onPressed: _isSubmitting || _isCapturingGps
                              ? null
                              : _captureLocation,
                          child: const Text('Cập nhật vị trí GPS'),
                        ),
                        if (_needsLocationSettings)
                          TextButton(
                            onPressed: Geolocator.openLocationSettings,
                            child: const Text('Mở cài đặt vị trí'),
                          ),
                        if (_needsAppSettings)
                          TextButton(
                            onPressed: Geolocator.openAppSettings,
                            child: const Text('Mở cài đặt ứng dụng'),
                          ),
                      ],
                    ),
                  ]),
            ),
            const SizedBox(height: 18),
            const Text('Ghi chú trải nghiệm',
                style: TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            TextField(
              hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
              controller: _noteController,
              maxLines: 3,
              decoration: const InputDecoration(
                  hintText: 'Chia sẻ cảm nhận của bạn về chuyến đi...',
                  border: OutlineInputBorder()),
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _isSubmitting ? null : _submit,
              style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF4E7567),
                  minimumSize: const Size.fromHeight(48),
                  shape: const StadiumBorder()),
              child: Text(_isSubmitting
                  ? 'Đang gửi...'
                  : widget.mission.isGps
                      ? 'Gửi check-in'
                      : 'Gửi minh chứng'),
            ),
          ],
        ),
      );
}
