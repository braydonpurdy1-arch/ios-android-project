// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "NovaCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14)
    ],
    products: [
        .library(name: "NovaCore", targets: ["NovaCore"])
    ],
    targets: [
        .target(name: "NovaCore"),
        .testTarget(name: "NovaCoreTests", dependencies: ["NovaCore"])
    ]
)
