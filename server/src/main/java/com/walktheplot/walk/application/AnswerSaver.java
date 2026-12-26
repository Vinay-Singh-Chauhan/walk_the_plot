package com.walktheplot.walk.application;

import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.shared.domain.ClientAnswerId;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.TransactionRunner;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Answer;
import com.walktheplot.walk.domain.Walk;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Saves an answer and its draft reports in one short transaction, on a freshly loaded walk, so the rules
 * see every answer that landed while Sarvam was thinking. Shared by voice and tap answers.
 */
final class AnswerSaver {
    private final WalkRepository walks;
    private final CreateDraftReports reports;
    private final TransactionRunner transactions;

    AnswerSaver(WalkRepository walks, CreateDraftReports reports, TransactionRunner transactions) {
        this.walks = walks;
        this.reports = reports;
        this.transactions = transactions;
    }

    record Saved(Answer answer, boolean created) {
    }

    Saved save(WalkId walkId, ClientAnswerId clientAnswerId, Function<Walk, Answer> record, GeoPoint point) {
        try {
            return transactions.inTransaction(() -> {
                Walk walk = walks.find(walkId).orElseThrow(WalkAccess.WalkAccessDeniedException::new);
                Optional<Answer> existing = walk.answer(clientAnswerId);
                if (existing.isPresent()) {
                    return new Saved(existing.get(), false);
                }
                Answer answer = record.apply(walk);
                walks.insertAnswer(walkId, answer);
                if (answer.outcome() == Outcome.PROBLEM) {
                    Map<ProblemType, ReportId> ids =
                        reports.createDrafts(walkId, answer.id(), walk.demo(), answer.findings(), point);
                    answer = answer.withReportIds(ids);
                    walks.updateAnswer(walkId, answer);
                }
                return new Saved(answer, true);
            });
        } catch (WalkRepository.DuplicateClientAnswerException e) {
            // A retry of the same answer was saved first: hand back that stored result.
            return walks.find(walkId)
                .flatMap(walk -> walk.answer(clientAnswerId))
                .map(answer -> new Saved(answer, false))
                .orElseThrow(() -> e);
        }
    }
}
