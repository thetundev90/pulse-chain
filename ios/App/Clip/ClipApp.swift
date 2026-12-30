// The Pulse Chain App Clip: a short demo that plays without installing the game.
// It is native SwiftUI, because Apple's design guidelines tell App Clips not to use web views. No ads, purchases or data collection.
import StoreKit
import SwiftUI

@main struct ClipApp: App {
    var body: some Scene {
        WindowGroup { ClipView().preferredColorScheme(.light).dynamicTypeSize(...DynamicTypeSize.xxxLarge) }
    }
}

struct ClipView: View {
    @StateObject private var game = Game()
    @State private var offer = false

    // Apple's own link to this clip. It needs no website and works once the game is on the App Store.
    private let link = URL(string: "https://appclip.apple.com/id?p=com.samirovsky.pulsechain.Clip")!

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text("\(game.left)").font(.title(40)).monospacedDigit()
                Text(game.left == 1 ? "tap left" : "taps left").font(.text(17))
                Spacer()
                Text("3 stars: use \(game.par) or fewer").font(.text(15))
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("taps")
            Text(game.tip).font(.text(17)).fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .topLeading).padding(.bottom, 8)
            PoolView(game: game)
                .overlay { ChainText(n: game.chain, cleared: game.phase == .cleared) }
        }
        .foregroundColor(.ink)
        .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 12)
        .background(Color.sea.ignoresSafeArea())
        .overlay {
            if game.phase == .failed || game.phase == .finished {
                ZStack(alignment: .top) {
                    Color.ink.opacity(0.55).ignoresSafeArea()
                    Group { if game.phase == .finished { finished } else { failed } }
                        .padding(EdgeInsets(top: 26, leading: 20, bottom: 18, trailing: 20))
                        .frame(maxWidth: 400)
                        .background(Color.paper, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
                        .padding(.horizontal, 16).padding(.top, 70)
                        .accessibilityAddTraits(.isModal)
                }
                .foregroundColor(.ink)
                .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.2), value: game.phase)
        .appStoreOverlay(isPresented: $offer) { SKOverlay.AppClipConfiguration(position: .bottom) }
        .onChange(of: game.phase) { if $0 == .finished { offer = true } }
    }

    private var finished: some View {
        VStack(spacing: 10) {
            Text(game.longest >= 5 ? "A chain of \(game.longest)!" : "Reef cleared!").font(.title(36)).accessibilityIdentifier("finished")
            HStack(spacing: 8) {
                ForEach(1..<4) { Image(systemName: "star.fill").foregroundColor($0 <= game.stars ? .star : Color(hex: 0xd8d3dd)) }
            }
            .font(.system(size: 42)).accessibilityElement().accessibilityLabel("\(game.stars) of 3 stars")
            Text(game.stars == 3 ? "\(game.used) taps, nothing wasted." : "\(game.used) taps. It can be done in \(game.par).").font(.text(17))
            Text("The full game has 40 free levels, a new board every day and Rush, where the fish never stop coming.")
                .font(.text(17)).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true).padding(.vertical, 4)
            Button("Get the full game") {
                offer = false
                DispatchQueue.main.async { offer = true }     // shows Apple's download banner again if it was closed
            }
            .buttonStyle(Pill(color: .hot))
            Button("Play again") { offer = false; game.start(1, guided: false) }.buttonStyle(Pill(color: .sun))
            ShareLink("Challenge a friend", item: link, message: Text("I cleared this reef in \(game.used) taps. Can you?"))
                .font(.button(18)).frame(minHeight: 44)
        }
    }

    private var failed: some View {
        VStack(spacing: 10) {
            Text(game.board.onlyClamsLeft ? "Only clams left" : "Out of taps").font(.title(34))
            Text(game.board.onlyClamsLeft ? "No puffer is left to open them. Try a different order." : "A different order will save you taps.")
                .font(.text(17)).multilineTextAlignment(.center).padding(.bottom, 4)
            Button("Try again") { game.start(game.stage, guided: false) }.buttonStyle(Pill(color: .hot))
            Button("Show me how") { game.start(game.stage, guided: true) }.buttonStyle(Pill(color: .sun))
        }
    }
}

private struct ChainText: View {
    let n: Int, cleared: Bool
    var body: some View {
        let text = cleared ? "Nice!" : n >= 3 ? "Chain \(n)" : ""
        ZStack {
            // An outline, so the words stay readable over the fish
            ForEach(0..<12) { k in
                Text(text).foregroundColor(.ink).offset(x: 5 * cos(Double(k) * .pi / 6), y: 5 * sin(Double(k) * .pi / 6))
            }
            Text(text).foregroundColor(.paper)
        }
        .font(.custom("Grandstander-Black", fixedSize: 54 + CGFloat(min(n, 13)) * 1.5))
        .allowsHitTesting(false).accessibilityHidden(true)
    }
}

private struct Pill: ButtonStyle {
    let color: Color
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.button(21)).foregroundColor(.ink)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(color, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .offset(y: configuration.isPressed ? 2 : 0)
    }
}
