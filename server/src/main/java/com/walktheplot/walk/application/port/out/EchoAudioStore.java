package com.walktheplot.walk.application.port.out;

import com.walktheplot.shared.domain.AnswerId;
import java.util.Optional;

/** Short-lived echo line audio (mp3) per answer. Lost on restart; the recorded clue covers that. */
public interface EchoAudioStore {
    void put(AnswerId answerId, byte[] mp3);

    Optional<byte[]> get(AnswerId answerId);
}
