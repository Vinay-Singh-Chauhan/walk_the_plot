package com.walktheplot.walk.fakes;

import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.Walk;
import com.walktheplot.walk.domain.WalkRuleViolation;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Stores copies, like a database would, and enforces the same two unique rules: one client answer ID per
 * walk and one accepted answer per question.
 */
public class InMemoryWalkRepository implements WalkRepository {
    private final Map<WalkId, Walk> walks = new LinkedHashMap<>();
    private final Map<WalkId, List<Answer>> answers = new LinkedHashMap<>();
    private Runnable beforeNextInsertAnswer;

    /** Runs once, just before the next answer insert (to simulate a request that lands at the same moment). */
    public void beforeNextInsertAnswer(Runnable action) {
        this.beforeNextInsertAnswer = action;
    }

    @Override
    public synchronized Optional<Walk> find(WalkId id) {
        Walk stored = walks.get(id);
        if (stored == null) {
            return Optional.empty();
        }
        return Optional.of(Walk.restore(stored.id(), stored.tokenHash(), stored.packId(), stored.packVersion(),
            stored.language(), stored.demo(), stored.startedAt(), stored.endedAt().orElse(null), stored.steps(),
            stored.activeSeconds(), stored.version(), answers.get(id)));
    }

    @Override
    public synchronized void insert(Walk walk) {
        walks.put(walk.id(), copy(walk, walk.version()));
        answers.put(walk.id(), new ArrayList<>());
    }

    @Override
    public synchronized void update(Walk walk) {
        Walk stored = walks.get(walk.id());
        if (stored == null || stored.version() != walk.version()) {
            throw new StaleWalkException();
        }
        walks.put(walk.id(), copy(walk, walk.version() + 1));
    }

    @Override
    public void insertAnswer(WalkId walkId, Answer answer) {
        Runnable action = beforeNextInsertAnswer;
        beforeNextInsertAnswer = null;
        if (action != null) {
            action.run();
        }
        synchronized (this) {
            List<Answer> list = answers.get(walkId);
            if (list.stream().anyMatch(a -> a.clientAnswerId().equals(answer.clientAnswerId()))) {
                throw new DuplicateClientAnswerException();
            }
            if (answer.accepted() && list.stream().anyMatch(a -> a.accepted() && a.beatId().equals(answer.beatId()))) {
                throw new WalkRuleViolation(WalkRuleViolation.Reason.ANSWER_ALREADY_ACCEPTED);
            }
            list.add(answer);
        }
    }

    @Override
    public synchronized void updateAnswer(WalkId walkId, Answer answer) {
        List<Answer> list = answers.get(walkId);
        list.replaceAll(a -> a.id().equals(answer.id()) ? answer : a);
    }

    @Override
    public synchronized int forgetTranscriptsBefore(Instant cutoff) {
        int count = 0;
        for (List<Answer> list : answers.values()) {
            for (int i = 0; i < list.size(); i++) {
                Answer a = list.get(i);
                if (a.transcript() != null && a.createdAt().isBefore(cutoff)) {
                    list.set(i, new Answer(a.id(), a.clientAnswerId(), a.beatId(), a.source(), a.outcome(), null,
                        a.findings(), a.clueKey(), a.reportIds(), a.echoRequested(), a.createdAt()));
                    count++;
                }
            }
        }
        return count;
    }

    @Override
    public synchronized int deleteUnfinishedStartedBefore(Instant cutoff) {
        List<WalkId> old = walks.values().stream()
            .filter(w -> !w.finished() && w.startedAt().isBefore(cutoff))
            .map(Walk::id)
            .toList();
        old.forEach(id -> {
            walks.remove(id);
            answers.remove(id);
        });
        return old.size();
    }

    public synchronized int answerCount(WalkId walkId) {
        return answers.getOrDefault(walkId, List.of()).size();
    }

    private static Walk copy(Walk walk, long version) {
        return Walk.restore(walk.id(), walk.tokenHash(), walk.packId(), walk.packVersion(), walk.language(),
            walk.demo(), walk.startedAt(), walk.endedAt().orElse(null), walk.steps(), walk.activeSeconds(), version,
            List.of());
    }
}
