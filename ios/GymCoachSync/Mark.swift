import SwiftUI

/// Logo uit public/logo.svg (halter met staand scherm en een lijn erboven), dezelfde vorm als het app-icoon.
struct Mark: View {
    var size: CGFloat = 72

    var body: some View {
        Canvas { ctx, canvas in
            let s = canvas.width / 1024
            func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ rad: CGFloat) -> Path {
                Path(roundedRect: CGRect(x: x * s, y: y * s, width: w * s, height: h * s), cornerRadius: rad * s)
            }
            let orange = Color(red: 1, green: 0.478, blue: 0.180)
            let dark = Color(red: 0.059, green: 0.063, blue: 0.071)
            let cream = Color(red: 1, green: 0.890, blue: 0.812)
            ctx.fill(box(0, 0, 1024, 1024, 224), with: .color(orange))
            ctx.fill(box(328, 196, 368, 72, 36), with: .color(dark))
            ctx.fill(box(328, 300, 72, 528, 36), with: .color(dark))
            ctx.fill(box(624, 300, 72, 528, 36), with: .color(dark))
            ctx.fill(box(228, 410, 72, 308, 36), with: .color(dark))
            ctx.fill(box(724, 410, 72, 308, 36), with: .color(dark))
            ctx.fill(box(400, 532, 224, 64, 0), with: .color(dark))
            let screen = box(448, 324, 128, 180, 20)
            ctx.fill(screen, with: .color(cream))
            ctx.stroke(screen, with: .color(dark), lineWidth: 16 * s)
            var line = Path()
            line.move(to: CGPoint(x: 472 * s, y: 470 * s))
            line.addLine(to: CGPoint(x: 494 * s, y: 440 * s))
            line.addLine(to: CGPoint(x: 514 * s, y: 456 * s))
            line.addLine(to: CGPoint(x: 552 * s, y: 378 * s))
            ctx.stroke(line, with: .color(orange), style: StrokeStyle(lineWidth: 16 * s, lineCap: .round, lineJoin: .round))
        }
        .frame(width: size, height: size)
        .accessibilityLabel("GymCoach")
    }
}
