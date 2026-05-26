# Graph Report - ./src  (2026-05-25)

## Corpus Check
- Corpus is ~27,210 words - fits in a single context window. You may not need a graph.

## Summary
- 893 nodes · 1282 edges · 68 communities (34 shown, 34 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 61 edges (avg confidence: 0.66)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Pipeline & Batch UI|Pipeline & Batch UI]]
- [[_COMMUNITY_Image Canvas & Measurement|Image Canvas & Measurement]]
- [[_COMMUNITY_Auth & State Management|Auth & State Management]]
- [[_COMMUNITY_Notification System|Notification System]]
- [[_COMMUNITY_Pipeline Stack Widget|Pipeline Stack Widget]]
- [[_COMMUNITY_Processing Pipeline Steps|Processing Pipeline Steps]]
- [[_COMMUNITY_Settings & Configuration|Settings & Configuration]]
- [[_COMMUNITY_Right Panel UI|Right Panel UI]]
- [[_COMMUNITY_Crop Overlay|Crop Overlay]]
- [[_COMMUNITY_Batch Processing Service|Batch Processing Service]]
- [[_COMMUNITY_UI Styling System|UI Styling System]]
- [[_COMMUNITY_Main Window Core|Main Window Core]]
- [[_COMMUNITY_Main Window Pipeline|Main Window Pipeline]]
- [[_COMMUNITY_Main Window Metadata|Main Window Metadata]]
- [[_COMMUNITY_License Verification|License Verification]]
- [[_COMMUNITY_Pipeline Worker|Pipeline Worker]]
- [[_COMMUNITY_Encoding Utilities|Encoding Utilities]]
- [[_COMMUNITY_Image Canvas & Ruler|Image Canvas & Ruler]]
- [[_COMMUNITY_Image Navigation|Image Navigation]]
- [[_COMMUNITY_Pipeline Output Generation|Pipeline Output Generation]]
- [[_COMMUNITY_Pipeline Model & Actions|Pipeline Model & Actions]]
- [[_COMMUNITY_Main Window Error Handling|Main Window Error Handling]]
- [[_COMMUNITY_Main Window Initialization|Main Window Initialization]]
- [[_COMMUNITY_Image Controller|Image Controller]]
- [[_COMMUNITY_Image Session Model|Image Session Model]]
- [[_COMMUNITY_Hardware Fingerprinting|Hardware Fingerprinting]]
- [[_COMMUNITY_Comparison Controls|Comparison Controls]]
- [[_COMMUNITY_Pipeline Controller|Pipeline Controller]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Image Service|Image Service]]
- [[_COMMUNITY_Navigation|Navigation]]
- [[_COMMUNITY_Core Init Py|Core Init Py]]
- [[_COMMUNITY_Services Init Py|Services Init Py]]
- [[_COMMUNITY_Pipeline Worker|Pipeline Worker]]
- [[_COMMUNITY_Batch Service|Batch Service]]
- [[_COMMUNITY_Batch Service|Batch Service]]
- [[_COMMUNITY_Image Service|Image Service]]
- [[_COMMUNITY_Image Service|Image Service]]
- [[_COMMUNITY_Image Service|Image Service]]
- [[_COMMUNITY_Image Service|Image Service]]
- [[_COMMUNITY_Image Service|Image Service]]
- [[_COMMUNITY_Measurement Service|Measurement Service]]
- [[_COMMUNITY_Measurement Service|Measurement Service]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Pipeline Service|Pipeline Service]]
- [[_COMMUNITY_Comparison Controls|Comparison Controls]]
- [[_COMMUNITY_Comparison Controls|Comparison Controls]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]
- [[_COMMUNITY_UI Styles|UI Styles]]

## God Nodes (most connected - your core abstractions)
1. `MainWindow` - 73 edges
2. `ImageCanvas` - 43 edges
3. `UnifiedRightPanel` - 27 edges
4. `CropOverlay` - 23 edges
5. `ImageNavigationWidget` - 22 edges
6. `PipelineStackWidget` - 22 edges
7. `PipelineExecutor` - 19 edges
8. `PipelineConstructionWidget` - 18 edges
9. `ProgressOverlay` - 16 edges
10. `RulerOverlay` - 15 edges

## Surprising Connections (you probably didn't know these)
- `main()` --calls--> `initialize_settings_interface()`  [INFERRED]
  main.py → services/settings_service.py
- `main()` --calls--> `is_session_active()`  [INFERRED]
  main.py → services/startup_validator.py
- `main()` --calls--> `MainWindow`  [INFERRED]
  main.py → ui/main_window.py
- `main()` --calls--> `initialize_notifications()`  [INFERRED]
  main.py → ui/notification_manager.py
- `PipelineExecutor` --uses--> `ImageNavigationController`  [INFERRED]
  ui/main_window.py → controllers/image_controller.py

## Communities (68 total, 34 thin omitted)

### Community 0 - "Pipeline & Batch UI"
Cohesion: 0.07
Nodes (20): QFrame, QPushButton, QWidget, BatchExecutionIntegrationWidget, HistogramWidget, IntegrationNodeWidget, A custom toggle switch styled for the node., The unified integration view for Batch Execution & Output.     Combines the Pip (+12 more)

### Community 1 - "Image Canvas & Measurement"
Cohesion: 0.06
Nodes (19): QGraphicsView, MeasurementService, Pure helpers for pixel-distance measurement formatting., Service for pixel distance and display formatting., ImageCanvas, Loads an image into the canvas., Load and set overlay image. Returns True on success., Show or hide the overlay. (+11 more)

### Community 2 - "Auth & State Management"
Cohesion: 0.06
Nodes (42): HMAC signature utilities for payload authentication., Verify HMAC-SHA256 signature for payload authentication., Backward-compatible alias for startup validation response checks., Generate HMAC-SHA256 signature for payload authentication., sign_payload(), verify_payload(), verify_response(), _check_server() (+34 more)

### Community 3 - "Notification System"
Cohesion: 0.06
Nodes (32): get_notification_manager(), initialize_notifications(), NotificationManager, NotificationWidget, Notification manager for non-blocking toast notifications.  This module provid, Setup fade animation., Individual toast notification widget., Show the notification with fade-in and auto-hide.          Args: (+24 more)

### Community 4 - "Pipeline Stack Widget"
Cohesion: 0.06
Nodes (22): HelpTooltip, PipelineNodeWidget, PipelineStackWidget, Pipeline Stack Widget - Reusable pipeline node stack component., A custom toggle switch styled for the node., Reusable pipeline stack widget with add button, nodes list, and drag-drop reorde, Load available processing nodes from step registry., # TODO: Project header — will be reworked later (+14 more)

### Community 5 - "Processing Pipeline Steps"
Cohesion: 0.07
Nodes (40): process(), CLAHE (Contrast Limited Adaptive Histogram Equalization) processing step.  Ada, Apply CLAHE to the input image.      Args:         image: Input image as nump, process(), Crop processing step.  Crops a region of interest from the image using numpy sli, Crop a region of interest from the image.      Args:         image: Input image, process(), Grayscale conversion processing step (placeholder).  This is a placeholder imp (+32 more)

### Community 6 - "Settings & Configuration"
Cohesion: 0.05
Nodes (31): get_node_parameters(), get_settings_interface(), Settings interface for persistent application configuration.  This module prov, Protocol for settings persistence.      Implementations may use QSettings, JSO, Get saved parameters for a specific node type., Save a single parameter value for a node type., Save all parameters for a node type at once., Clear saved parameters for a specific node type. (+23 more)

### Community 7 - "Right Panel UI"
Cohesion: 0.06
Nodes (22): Unified Right Panel - Dynamic switching between image metadata and node properti, Create the node properties panel (Page 1)., Add a metadata property row., Switch to metadata page and optionally update data.          Args:, Right panel that switches between image metadata and node properties., Update metadata display with image data., Switch to properties page and show node parameters.          Args:, Clear all widgets from params layout. (+14 more)

### Community 8 - "Crop Overlay"
Cohesion: 0.07
Nodes (20): CropOverlay, Crop overlay widget for interactive crop selection on the canvas.  Provides a dr, Update handle positions based on current rect., Set the maximum bounds for the crop overlay.          Args:             max_rect, Ensure crop rect stays within max_rect bounds., Check if position is over a handle.          Args:             pos: Position in, Interactive crop selection overlay with draggable handles.          This overlay, Update cursor based on hover position. (+12 more)

### Community 9 - "Batch Processing Service"
Cohesion: 0.08
Nodes (18): BatchService, BatchState, Batch processing service for folder-mode execution.  This module manages batch, Check if batch processing is currently active., Immutable state container for batch processing., Return True when batch orchestration is active., Return total number of items in the queue., Return the current item being processed, or None. (+10 more)

### Community 10 - "UI Styling System"
Cohesion: 0.09
Nodes (27): base(), buttons(), canvas(), cards(), ComponentStyles, dialogs(), get_global_stylesheet(), inputs() (+19 more)

### Community 11 - "Main Window Core"
Cohesion: 0.07
Nodes (15): QMainWindow, MainWindow, Handle pipeline progress updates from worker thread., Handle step completion from worker thread., Handle Show Mask toggle., Show the final ruler measurement in the status bar., Set the application mode (called by ImageNavigationController)., Main application window combining image navigation and pipeline features. (+7 more)

### Community 12 - "Main Window Pipeline"
Cohesion: 0.08
Nodes (15): Handle worker started signal in the main thread., Show inline progress overlay on canvas., ProgressOverlay, Progress overlay widget for non-blocking processing indication.  This module p, Handle cancel button click., Show the overlay and start progress indication.          Args:             me, Non-modal progress overlay for pipeline processing.      Unlike ProcessingDial, Update progress status.          Args:             message: New status messag (+7 more)

### Community 13 - "Main Window Metadata"
Cohesion: 0.10
Nodes (12): Apply the shared toolbar active/inactive styling., Synchronize ruler button state with the canvas., Get metadata for currently loaded image., Get dimensions of current image., Get formatted file size., Load image to canvas (called by ImageNavigationController)., Create and arrange the main UI components., Update UI based on whether an image is loaded. (+4 more)

### Community 14 - "License Verification"
Cohesion: 0.12
Nodes (16): _cache_dir(), _cache_path(), get_machine_id(), LicenseGuard, LicenseResult, License Guard - Checks license status via Cloudflare Worker.  Pure Python (no, POST to the Worker /check endpoint. Returns response dict or None., Read cached license status.          Returns (status_str, cached_at_datetime) (+8 more)

### Community 15 - "Pipeline Worker"
Cohesion: 0.15
Nodes (12): PipelineWorker, Execute image processing pipeline steps in a worker thread., QObject, PipelineExecutor, Continue with next queued item or emit aggregate completion summary., Update status bar, cursor, and run button during execution., Stop and clean up worker thread resources., Manage PipelineWorker lifecycle and background thread cleanup. (+4 more)

### Community 16 - "Encoding Utilities"
Cohesion: 0.14
Nodes (19): decode_secure(), deobfuscate_string(), encode_for_config(), encode_secure(), generate_key(), obfuscate_string(), Secure string encoding utilities., XOR decode (same as encode - XOR is symmetric). (+11 more)

### Community 17 - "Image Canvas & Ruler"
Cohesion: 0.13
Nodes (8): QGraphicsObject, Passive scene-level ruler overlay for the image canvas., Passive overlay that renders a measurement line and label., No direct painting; child items render the overlay., Set the image-space bounds for clamping endpoints., Show a new measurement line and label., Hide the measurement overlay and reset its state., RulerOverlay

### Community 19 - "Pipeline Output Generation"
Cohesion: 0.16
Nodes (18): apply_overlay_to_image(), create_green_mask_overlay(), create_report_header(), get_base_name(), _get_logo_path(), _node_enabled(), _node_parameters(), _node_type() (+10 more)

### Community 20 - "Pipeline Model & Actions"
Cohesion: 0.14
Nodes (10): PipelineNode, Main Window - Combined Image Navigation and Pipeline Construction., Refresh the pipeline stack view from controller., Enable run button when pipeline has required nodes., Open single image dialog., Create an image folder input node in the pipeline.          Args:, Add a new pipeline step., Create a single image input node in the pipeline.          Args: (+2 more)

### Community 21 - "Main Window Error Handling"
Cohesion: 0.12
Nodes (9): Apply successful pipeline output and restore UI state., Handle worker errors and restore UI state., Show error details for failed pipeline execution., Hide progress overlay., Handle mask save completion from worker., Handle Original/Processed toggle., Restore overlay after base image changes when mask is available., Update file list in right panel folder explorer. (+1 more)

### Community 22 - "Main Window Initialization"
Cohesion: 0.12
Nodes (7): Apply application-wide styles., Create status bar widgets for pipeline processing feedback., Create the top header bar., Initialize data models., Load available processing nodes from step registry., Initialize controllers., Wire up all signal/slot connections.

### Community 23 - "Image Controller"
Cohesion: 0.19
Nodes (7): ImageNavigationController, Acts as the glue between the ImageNavigationWidget (View) and ImageSessionModel, Called by the View when a single file is selected from OS dialog., Called by the View when a folder is selected from OS dialog., Called by the View when an item is clicked in the file list., Syncs the entire View state with the Model's current state., Extracts metadata via Model and Qt, then pushes string values to the View.

### Community 24 - "Image Session Model"
Cohesion: 0.14
Nodes (7): ImageSessionModel, Sets the model state to a single valid image., Sets the model state to a folder and loads all valid images., Manages the current state of an image viewing session (single file or folder)., Sets the active image from the currently loaded folder., Clears the session state., Returns format e.g. '1.50 MB' or '500 KB' for a given file without using Qt.

### Community 25 - "Hardware Fingerprinting"
Cohesion: 0.21
Nodes (13): get_appdata_path(), get_machine_id(), get_or_create_machine_id(), get_persisted_machine_id(), get_persistence_path(), persist_machine_id(), Hardware Fingerprint Module - Task 2  Generates a stable per-machine hardware, Get existing or create new machine ID.      Returns:         64-character hex (+5 more)

### Community 26 - "Comparison Controls"
Cohesion: 0.15
Nodes (6): ComparisonControls, Comparison controls for original/processed and mask overlay toggles., Reset to default state and hide., Widget with toggle buttons for before/after comparison and mask overlay., Enable/disable mask toggle based on availability., Set view mode externally ('original' or 'processed').

### Community 27 - "Pipeline Controller"
Cohesion: 0.23
Nodes (3): PipelineController, Reorder pipeline nodes based on new position.          Args:             node, Pipeline

### Community 28 - "Pipeline Service"
Cohesion: 0.20
Nodes (3): PipelineService, Pipeline service for helper operations on pipeline nodes.  This module provide, Service for pipeline helper operations.

### Community 29 - "Image Service"
Cohesion: 0.25
Nodes (5): collect_folder_batch_input_snapshot(), ImageService, is_generated_artifact_filename(), Image path utilities and file management services.  This module provides pure, Service for image path operations and file utilities.

### Community 30 - "Navigation"
Cohesion: 0.25
Nodes (4): NavigationManager, Register a new mode with its central widget and a list         of dock widget n, Manages switching between different central views or modes     in the applicati, Switch to a registered mode.

## Knowledge Gaps
- **34 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MainWindow` connect `Main Window Core` to `Image Canvas & Measurement`, `Pipeline Stack Widget`, `Right Panel UI`, `Main Window Pipeline`, `Main Window Metadata`, `License Verification`, `Pipeline Worker`, `Pipeline Model & Actions`, `Main Window Error Handling`, `Main Window Initialization`, `Image Controller`, `Image Session Model`, `Comparison Controls`, `Pipeline Controller`?**
  _High betweenness centrality (0.465) - this node is a cross-community bridge._
- **Why does `main()` connect `License Verification` to `Notification System`, `Auth & State Management`, `Main Window Core`, `Settings & Configuration`?**
  _High betweenness centrality (0.277) - this node is a cross-community bridge._
- **Why does `ImageCanvas` connect `Image Canvas & Measurement` to `Crop Overlay`, `Main Window Core`, `Main Window Metadata`, `Pipeline Worker`, `Image Canvas & Ruler`, `Image Navigation`?**
  _High betweenness centrality (0.218) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `MainWindow` (e.g. with `ImageSessionModel` and `Pipeline`) actually correct?**
  _`MainWindow` has 12 INFERRED edges - model-reasoned connections that need verification._
- **Are the 7 inferred relationships involving `ImageCanvas` (e.g. with `MeasurementService` and `CropOverlay`) actually correct?**
  _`ImageCanvas` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Are the 3 inferred relationships involving `UnifiedRightPanel` (e.g. with `PipelineExecutor` and `MainWindow`) actually correct?**
  _`UnifiedRightPanel` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `CropOverlay` (e.g. with `ImageCanvas` and `.__init__()`) actually correct?**
  _`CropOverlay` has 2 INFERRED edges - model-reasoned connections that need verification._